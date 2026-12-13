// Recettes spéciales d'Industrialist Calculator (Pollywrath, MIT, src/data/special_recipes, commit 4d14532 lu le
// 2026-12-13) : leurs bâtiments à réglages (Chemical Plant, Mineshaft Drill, Tree Farm, Alloyer…). Leur sauvegarde
// ne garde que l'identifiant et les réglages du nœud ; la recette se recalcule. Retours du 2026-12-13 : un graphe
// importé doit être celui de leur site, réglages compris.
//
// Chaque nœud réglé devient une variante de notre recette, dont l'identifiant porte le réglage :
//   chemical_plant_05~v150e100             vitesse 150 %, efficacité 100 %
//   alloyer_01~t250                        vapeur à 250 °C
//   mineshaft_drill@6000~steel.hydrochloric.1   profondeur, tête, acide, huile
// Le graphe, le solveur et le plan de pose la traitent comme une recette ordinaire (withVariants). Les quantités
// de base restent les nôtres (wiki) ; seul l'effet du réglage vient de leur code quand le wiki ne le donne pas
// (températures : POL-12, POL-16), marqué « à vérifier ». Un réglage qu'on ne sait pas reproduire est signalé,
// jamais deviné.

import { indexProducers, type GameData } from "../data.ts";
import { doubtHelp } from "../doubts.ts";
import { msg } from "../message.ts";
import { mineshaftRecipe, ACID_IDS, HEAD_IDS, MINESHAFT_PREFIX, type AcidId, type HeadId, type MineshaftFile } from "../mineshaft.ts";
import type { FarmRates } from "../modular-calc.ts";
import type { Recipe, VerifyFlag } from "../types.ts";

/** Ce qu'il faut pour bâtir les variantes : notre modèle du Mineshaft Drill, nos taux de ferme d'arbres. */
export type SpecialCtx = { mineshaft?: MineshaftFile | null; farm?: FarmRates | null };

/** Ce que devient un de leurs nœuds spéciaux chez nous. */
export type SpecialImport =
  | {
      /** Notre recette (variante comprise). */
      recipeId: string;
      /** Multiplie leur nombre de machines (Tree Farm : arbres récoltés par ferme). */
      machinesFactor: number;
      /** Réglages du nœud pas reproduits (leur clé = valeur), à signaler. */
      lost: string[];
    }
  | null;

const num = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? x : d);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Leurs recettes spéciales sans réglage qui change nos quantités : la nôtre telle quelle. */
const PLAIN: Record<string, string> = {
  r_air_separation_unit_01: "air_separation_unit_01",
  r_polisher_01: "polisher_01",
  r_geothermal_well_01: "geothermal_well_01",
  r_geothermal_well_02: "geothermal_well_02",
  r_geothermal_well_03: "geothermal_well_03",
};
/** Leurs recettes dont des réglages changent la recette, mais pas reproduits ici (températures des échangeurs…). */
const SETTINGS_NOT_REPRODUCED: Record<string, string> = {
  r_heat_exchanger_01: "heat_exchanger_01",
  r_heat_exchanger_02: "heat_exchanger_02",
  r_vertical_heat_exchanger_01: "vertical_heat_exchanger_01",
  r_vertical_heat_exchanger_02: "vertical_heat_exchanger_02",
  r_steam_condenser_01: "steam_condenser_01",
  r_boiler_01: "boiler_01",
};
/** Réglages par défaut chez eux : un nœud qui les garde n'a rien perdu. */
const THEIR_DEFAULTS: Record<string, Record<string, unknown>> = {
  r_heat_exchanger_01: { water_temp: 18, coolant_temp: 330, heat_loss: 1 },
  r_heat_exchanger_02: { water_temp: 18, coolant_temp: 330, heat_loss: 1 },
  r_vertical_heat_exchanger_01: { water_temp: 18, coolant_temp: 330, heat_loss: 1 },
  r_vertical_heat_exchanger_02: { water_temp: 18, coolant_temp: 330, heat_loss: 1 },
  r_steam_condenser_01: { coolant_temp: 21, steam_temp: 198 },
};

/** Familles « température de la vapeur » : notre recette, leur effet de la température (POL-16). */
type TempFamily = { ours: string; def: number; kind: "cycle" | "outputs" | "water"; f: (t: number) => number };
const alloyerCycle = (t: number) => Math.max(2, 40 / (1 + Math.max(0, t) / 100));
const liquefactionCycle = (t: number) => (t * 1.1 > 350 ? 10 : Math.round(10 + 2000 / (t * 1.1)));
const crackingCycle = (t: number) => Math.ceil(900 * clamp(1 - Math.max(0, t) / 400, 0.1, 1)) / 30;
const drillMult = (t: number) => clamp(t / 100, 0, 4);
const treatmentQty = (t: number) => Math.min(120, Math.abs(0.176 * t));
const TEMP: Record<string, TempFamily> = {
  r_alloyer_01: { ours: "alloyer_01", def: 300, kind: "cycle", f: alloyerCycle },
  r_alloyer_02: { ours: "alloyer_02", def: 300, kind: "cycle", f: alloyerCycle },
  r_alloyer_03: { ours: "alloyer_03", def: 300, kind: "cycle", f: alloyerCycle },
  r_coal_liquefaction_plant_01: { ours: "coal_liquefaction_plant_01", def: 400, kind: "cycle", f: liquefactionCycle },
  r_industrial_drill_01: { ours: "industrial_drill_01", def: 400, kind: "outputs", f: drillMult },
  r_industrial_drill_02: { ours: "industrial_drill_02", def: 400, kind: "outputs", f: drillMult },
  r_industrial_drill_03: { ours: "industrial_drill_03", def: 400, kind: "outputs", f: drillMult },
  ...Object.fromEntries([1, 2, 3, 4, 5].map((k) => [`r_steam_cracking_plant_0${k}`, { ours: `steam_cracking_plant_0${k}`, def: 400, kind: "cycle", f: crackingCycle } satisfies TempFamily])),
  ...Object.fromEntries([1, 2, 3].map((k) => [`r_water_treatment_plant_0${k}`, { ours: `water_treatment_plant_0${k}`, def: 4000 / 11, kind: "water", f: treatmentQty } satisfies TempFamily])),
};
const TEMP_BY_OURS = new Map(Object.values(TEMP).map((x) => [x.ours, x]));

/** Industrial Firebox : leur procédé × leur combustible → notre recette (une par combustible chez nous). */
const FUELS = ["Coke Fuel", "Coal", "Planks", "Oak Log"];
const FIREBOX: Record<string, number> = { r_industrial_firebox_01: 1, r_industrial_firebox_02: 5, r_industrial_firebox_03: 9, r_industrial_firebox_04: 13, r_industrial_firebox_05: 17, r_industrial_firebox_06: 21 };

/** Leurs identifiants de recettes spéciales qu'on sait relier (pour la table d'import). */
export const SPECIAL_IDS: readonly string[] = [
  ...Object.keys(PLAIN),
  ...Object.keys(SETTINGS_NOT_REPRODUCED),
  ...Object.keys(TEMP),
  ...Object.keys(FIREBOX),
  "r_industrial_firebox_07",
  ...Array.from({ length: 15 }, (_, i) => `r_chemical_plant_${String(i + 1).padStart(2, "0")}`),
  "r_mineshaft_drill_01",
  "r_tree_farm_01",
  "r_logic_assembler_01",
];

/** Chemical Plant : multiplicateurs de l'écran pour une vitesse et une efficacité (%), paliers de 5 %. */
export function chemicalPlantFactors(speed: number, efficiency: number): { inputs: number; outputs: number; energy: number } {
  const s = (clamp(speed, 50, 200) - 100) / 5;
  const e = (clamp(efficiency, 80, 120) - 100) / 5;
  const io = 1 + s * 0.05;
  const powS = 1 + s * (s < 0 ? 1 / 15 : 0.1);
  const inE = 1 + e * (e < 0 ? -0.0625 : -1 / 24);
  const powE = 1 + e * (e < 0 ? 0.05 : 0.25);
  return { inputs: io * inE, outputs: io, energy: powS + powE - 1 };
}

/**
 * Ce que devient leur nœud spécial chez nous, avec ses réglages. null : pas d'équivalent (centrales, turbines,
 * dépôts, générateurs… : POL-10).
 */
export function importSpecial(theirId: string, settings: Record<string, unknown>, data: GameData, ctx: SpecialCtx = {}): SpecialImport {
  const has = (id: string) => data.recipes.has(id);
  if (PLAIN[theirId]) return has(PLAIN[theirId]) ? { recipeId: PLAIN[theirId], machinesFactor: 1, lost: [] } : null;
  if (SETTINGS_NOT_REPRODUCED[theirId]) {
    const ours = SETTINGS_NOT_REPRODUCED[theirId];
    if (!has(ours)) return null;
    const def = THEIR_DEFAULTS[theirId] ?? {};
    const lost = Object.entries(settings)
      .filter(([k, v]) => def[k] === undefined || def[k] !== v)
      .map(([k, v]) => `${k} = ${String(v)}`);
    return { recipeId: ours, machinesFactor: 1, lost };
  }
  const temp = TEMP[theirId];
  if (temp) {
    if (!has(temp.ours)) return null;
    const t = num(settings.steam_temp, temp.def);
    return { recipeId: Math.abs(t - temp.def) < 1e-9 ? temp.ours : `${temp.ours}~t${round(t)}`, machinesFactor: 1, lost: [] };
  }
  if (theirId in FIREBOX || theirId === "r_industrial_firebox_07") {
    if (theirId === "r_industrial_firebox_07") return has("industrial_firebox_25") ? { recipeId: "industrial_firebox_25", machinesFactor: 1, lost: [] } : null;
    const fuel = typeof settings.fuel_type === "string" ? settings.fuel_type : "Coal";
    const k = FUELS.indexOf(fuel);
    if (k < 0) return null;
    const ours = `industrial_firebox_${String(FIREBOX[theirId]! + k).padStart(2, "0")}`;
    return has(ours) ? { recipeId: ours, machinesFactor: 1, lost: [] } : null;
  }
  const cp = /^r_chemical_plant_(\d\d)$/.exec(theirId);
  if (cp) {
    const ours = `chemical_plant_${cp[1]}`;
    if (!has(ours)) return null;
    const v = round(num(settings.speed_factor, 100));
    const e = round(num(settings.efficiency_factor, 100));
    return { recipeId: v === 100 && e === 100 ? ours : `${ours}~v${v}e${e}`, machinesFactor: 1, lost: [] };
  }
  if (theirId === "r_mineshaft_drill_01") {
    const file = ctx.mineshaft;
    if (!file) return null;
    const depth = num(settings.depth, 9000);
    const head = String(settings.drill_head ?? "tungsten") as HeadId;
    const acid = String(settings.acid_type ?? "sulfuric") as AcidId;
    const oil = settings.has_machine_oil === "Yes";
    if (!HEAD_IDS.includes(head) || !ACID_IDS.includes(acid) || !file.depths.some((d) => d.depth === depth)) return null;
    return { recipeId: `${MINESHAFT_PREFIX}${depth}~${head}.${acid}.${oil ? 1 : 0}`, machinesFactor: 1, lost: [] };
  }
  if (theirId === "r_tree_farm_01") {
    // Une de leurs fermes = autant de nos arbres que leur ferme en récolte, chacun avec sa part de l'eau des
    // arroseurs (variante tree_01~f…). Leur règle : un récolteur coupe un arbre toutes les 11 s, les arroseurs ne
    // limitent pas les arbres. Autre arbre ou contrôleur Igloo : pas chez nous (POL-15).
    const rates = ctx.farm;
    const tree = data.recipes.get("tree_01");
    if (!rates || !tree?.durationS) return null;
    const lost: string[] = [];
    if (settings.tree_id !== undefined && settings.tree_id !== "m_tree") lost.push(`tree_id = ${String(settings.tree_id)}`);
    if (settings.controller_id !== undefined && settings.controller_id !== "m_tree_farm_controller") lost.push(`controller_id = ${String(settings.controller_id)}`);
    const trees = round(num(settings.tree_count, 600));
    const harvesters = round(num(settings.harvester_count, 20));
    const sprinklers = round(num(settings.sprinkler_count, 24));
    const harvested = treeFarmHarvested(trees, harvesters, tree.durationS);
    if (!(harvested > 0)) return null;
    return { recipeId: `tree_01~f${trees}h${harvesters}s${sprinklers}`, machinesFactor: harvested, lost };
  }
  if (theirId === "r_logic_assembler_01") {
    // Leur Logic Assembler vise une puce (réglage) ; chez nous, seul le 2x Microchip a sa recette.
    return settings.target_chip === "p_2x_microchip" && has("logic_assembler_01") ? { recipeId: "logic_assembler_01", machinesFactor: 1, lost: [] } : null;
  }
  return null;
}

const round = (x: number) => Math.round(x * 1000) / 1000;

/** Arbres coupés d'une de leurs fermes, par pousse (leur calculateActualHarvestRate : un arbre / 11 s / récolteur). */
const treeFarmHarvested = (trees: number, harvesters: number, growthS: number) => Math.min(trees, (harvesters * growthS) / 11);

/** Doute d'un réglage importé : sa valeur, et sa description entière (ce qu'on sait, ce qui manque, quoi relever). */
const flag = (field: string, what: string, help: VerifyFlag["help"]): VerifyFlag => ({ field, reason: "variable", detail: msg("pw.setting", { what }), help });
const firstKey = (o: Record<string, unknown>, skip?: (k: string) => boolean) => Object.keys(o).find((k) => !skip?.(k)) ?? "";

/** Variante d'une recette (identifiant « base~réglage ») ; null si l'identifiant n'en est pas une ou est illisible. */
export function variantRecipe(data: GameData, id: string, ctx: SpecialCtx = {}): Recipe | null {
  const mineshaft = ctx.mineshaft;
  const i = id.indexOf("~");
  if (i < 0) return null;
  const baseId = id.slice(0, i);
  const spec = id.slice(i + 1);
  if (baseId.startsWith(MINESHAFT_PREFIX)) {
    const m = /^(\w+)\.(\w+)\.([01])$/.exec(spec);
    const depth = Number(baseId.slice(MINESHAFT_PREFIX.length));
    if (!m || !mineshaft || !HEAD_IDS.includes(m[1] as HeadId) || !ACID_IDS.includes(m[2] as AcidId)) return null;
    const machine = data.machines.get(mineshaft.meta.machine);
    const r = mineshaftRecipe(mineshaft, depth, { depth, head: m[1] as HeadId, acid: m[2] as AcidId, oil: m[3] === "1" }, machine?.unlockedBy ?? null, (x) => data.items.get(x)?.name ?? x);
    return r ? { ...r, id } : null;
  }
  const base = data.recipes.get(baseId);
  if (!base) return null;
  const scale = (o: Record<string, number | null>, k: number, keep?: (item: string) => boolean) => Object.fromEntries(Object.entries(o).map(([x, q]) => [x, q === null || keep?.(x) ? q : q * k]));
  const farm = /^f([\d.]+)h([\d.]+)s([\d.]+)$/.exec(spec);
  if (farm && baseId === "tree_01") {
    // Un arbre récolté de leur ferme : sa part de l'eau des arroseurs pendant une pousse.
    const rates = ctx.farm;
    const harvested = base.durationS ? treeFarmHarvested(Number(farm[1]), Number(farm[2]), base.durationS) : 0;
    if (!rates || !(harvested > 0)) return null;
    // Notre ferme compte déjà l'eau par arbre (evalRecipe, S13) : on y met celle de leurs arroseurs.
    if (!base.farm) return null;
    const waterLpsPerTree = (Number(farm[3]) * rates.waterLpsPerSprinkler.value) / harvested;
    const what = `${farm[1]} / ${farm[2]} / ${farm[3]}`;
    return { ...base, id, farm: { ...base.farm, waterLpsPerTree }, verify: [...base.verify, flag("parts", what, doubtHelp("farmHarvesters", { n: round(base.durationS! / 11), g: base.durationS!, s: what, h: round(harvested) }, { known: "pwFarm" }))] };
  }
  const cp = /^v([\d.]+)e([\d.]+)$/.exec(spec);
  if (cp && base.machine === "chemical-plant") {
    // Le réglage du nœud remplace l'écran réglé pour le plan (S10) : on repart des valeurs à 1×.
    const f = chemicalPlantFactors(Number(cp[1]), Number(cp[2]));
    const { screen, ...rest } = base;
    const b0 = screen?.base ?? base;
    return {
      ...rest,
      id,
      inputs: scale(b0.inputs, f.inputs),
      outputs: scale(b0.outputs, f.outputs),
      energyMFps: b0.energyMFps === null ? null : b0.energyMFps * f.energy,
      // Bornes de l'écran données par le wiki (vitesse 50 à 200 %, efficacité 80, 100 ou 120 %) : rien à vérifier.
      // Entre elles, les crans réguliers sont la règle de leur calculateur.
      verify: [
        ...base.verify.filter((v) => !(v.reason === "variable" && v.mode?.startsWith("plant_speed"))),
        ...([80, 100, 120].includes(Number(cp[2])) && (Number(cp[1]) >= 100 || Number(cp[1]) === 50)
          ? []
          : [flag(`inputs.${firstKey(b0.inputs)}`, `${cp[1]} % / ${cp[2]} %`, doubtHelp("pwChem", { s: `${cp[1]} % / ${cp[2]} %` }))]),
      ],
    };
  }
  const tm = /^t(-?[\d.]+)$/.exec(spec);
  const fam = TEMP_BY_OURS.get(baseId);
  if (tm && fam) {
    const t = Number(tm[1]);
    const k = fam.f(t) / fam.f(fam.def);
    const what = `${round(t)} °C`;
    const help = doubtHelp("pwTemp", { m: data.machines.get(base.machine)?.name ?? base.machine, d: round(fam.def), t: round(t) });
    if (fam.kind === "cycle") return base.durationS === null ? null : { ...base, id, durationS: base.durationS * k, verify: [...base.verify, flag("durationS", what, help)] };
    if (fam.kind === "outputs") return { ...base, id, outputs: scale(base.outputs, k), verify: [...base.verify, flag(`outputs.${firstKey(base.outputs)}`, what, help)] };
    // Water Treatment : l'eau qui entre et l'eau distillée qui sort suivent la température, pas la vapeur.
    const steam = (x: string) => x === "steam";
    return { ...base, id, inputs: scale(base.inputs, k, steam), outputs: scale(base.outputs, k, steam), verify: [...base.verify, flag(`outputs.${firstKey(base.outputs, steam)}`, what, help)] };
  }
  return null;
}

/** Données avec les variantes citées (identifiants « base~réglage ») ; data tel quel s'il n'y en a pas de nouvelle. */
export function withVariants(data: GameData, ids: Iterable<string>, ctx: SpecialCtx = {}): GameData {
  let recipes: Map<string, Recipe> | null = null;
  for (const id of ids) {
    if (!id.includes("~") || data.recipes.has(id) || recipes?.has(id)) continue;
    const r = variantRecipe(data, id, ctx);
    if (!r) continue;
    recipes ??= new Map(data.recipes);
    recipes.set(id, r);
  }
  return recipes ? { ...data, recipes, producers: indexProducers(recipes) } : data;
}

/**
 * Export (aller-retour) : leur recette spéciale et ses réglages pour une de nos recettes (variante comprise).
 * null : la recette n'est pas une de leurs recettes spéciales (table ordinaire), ou sans équivalent chez eux.
 */
export function specialFor(recipeId: string): { theirId: string; settings: Record<string, unknown> } | null {
  const i = recipeId.indexOf("~");
  const base = i < 0 ? recipeId : recipeId.slice(0, i);
  const spec = i < 0 ? "" : recipeId.slice(i + 1);
  for (const [theirs, ours] of Object.entries({ ...PLAIN, ...SETTINGS_NOT_REPRODUCED })) if (ours === base && !spec) return { theirId: theirs, settings: {} };
  for (const [theirs, fam] of Object.entries(TEMP)) if (fam.ours === base) return { theirId: theirs, settings: { steam_temp: spec.startsWith("t") ? Number(spec.slice(1)) : fam.def } };
  const cp = /^chemical_plant_(\d\d)$/.exec(base);
  if (cp) {
    const m = /^v([\d.]+)e([\d.]+)$/.exec(spec);
    return { theirId: `r_chemical_plant_${cp[1]}`, settings: { speed_factor: m ? Number(m[1]) : 100, efficiency_factor: m ? Number(m[2]) : 100 } };
  }
  const fb = /^industrial_firebox_(\d\d)$/.exec(base);
  if (fb) {
    const k = Number(fb[1]);
    if (k === 25) return { theirId: "r_industrial_firebox_07", settings: {} };
    const theirs = Object.entries(FIREBOX).find(([, start]) => k >= start && k < start + 4);
    return theirs ? { theirId: theirs[0], settings: { fuel_type: FUELS[k - theirs[1]] } } : null;
  }
  if (base.startsWith(MINESHAFT_PREFIX)) {
    const m = /^(\w+)\.(\w+)\.([01])$/.exec(spec);
    if (!m) return null;
    return { theirId: "r_mineshaft_drill_01", settings: { depth: Number(base.slice(MINESHAFT_PREFIX.length)), drill_head: m[1], acid_type: m[2], has_machine_oil: m[3] === "1" ? "Yes" : "No" } };
  }
  if (base === "logic_assembler_01") return { theirId: "r_logic_assembler_01", settings: { target_chip: "p_2x_microchip" } };
  return null;
}

/** Réglage d'une variante, en clair et court (« 100 % / 120 % », « 250 °C »…) ; null pour une recette ordinaire. */
export function variantSetting(recipeId: string): string | null {
  const i = recipeId.indexOf("~");
  if (i < 0) return null;
  const spec = recipeId.slice(i + 1);
  const cp = /^v([\d.]+)e([\d.]+)$/.exec(spec);
  if (cp) return `${cp[1]} % / ${cp[2]} %`;
  const tm = /^t(-?[\d.]+)$/.exec(spec);
  if (tm) return `${tm[1]} °C`;
  const farm = /^f([\d.]+)h([\d.]+)s([\d.]+)$/.exec(spec);
  if (farm) return `${farm[1]} / ${farm[2]} / ${farm[3]}`;
  return spec.split(".").join(" · ");
}
