// Retours de Jolly (2026-12-13) : son graphe « 352 Coal/s » d'Industrialist Calculator (capture
// retours/2026-12-13/5.webp, reconstitué dans src/ui/fixtures/pollywrath-jolly-coal.json) doit s'importer tel quel :
// Chemical Plant réglé, Mineshaft Drill, Tree Farm, Air Separation Unit, et toutes les liaisons.
import { describe, expect, it } from "vitest";
import energyJson from "../../../data/energy.json";
import interfacesJson from "../../../data/interfaces.json";
import itemsJson from "../../../data/items.json";
import machinesJson from "../../../data/machines.json";
import mineshaftJson from "../../../data/mineshaft.json";
import modularJson from "../../../data/modular.json";
import overridesJson from "../../../data/overrides.json";
import mapJson from "../../../data/pollywrath-map.json";
import recipesJson from "../../../data/recipes.json";
import researchJson from "../../../data/research.json";
import jolly from "../../ui/fixtures/pollywrath-jolly-coal.json";
import { parsePollywrathSave, type PollywrathMap } from "../../ui/pollywrath-import.ts";
import { buildGameData, type RawFiles } from "../data.ts";
import { solve } from "../solve.ts";
import type { MineshaftFile } from "../mineshaft.ts";
import { farmRates } from "../modular-calc.ts";
import type { ModularFile } from "../modular.ts";
import { balanceGraph, chemicalPlantFactors, exportPollywrath, pollywrathToGraph, specialFor, variantRecipe, type PollywrathMapFile } from "./index.ts";

const MINESHAFT = mineshaftJson as unknown as MineshaftFile;
const files = { items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson, interfaces: interfacesJson, modular: modularJson, mineshaft: MINESHAFT } as unknown as RawFiles;
const { data } = buildGameData(files, [overridesJson as never]);
const map = mapJson as unknown as PollywrathMapFile;
const world = { pollutionPct: 0 };
const ctx = { mineshaft: MINESHAFT, farm: farmRates(modularJson as unknown as ModularFile) };
const imp = pollywrathToGraph(jolly, data, map, { world, ...ctx })!;
const node = (id: string) => imp.graph.nodes.find((n) => n.x === jolly.data.nodes.find((x) => x.id === id)!.position.x && n.y === jolly.data.nodes.find((x) => x.id === id)!.position.y)!;
const bal = balanceGraph(imp.graph, imp.data, world);
/** Débit d'une prise du nœud, par seconde. */
const rate = (id: string, side: "ins" | "outs", item: string) => bal.nodes.get(node(id).id)![side].find((p) => p.item === item)!.perMin / 60;

describe("graphe de Jolly (Coal 352/s) importé d'Industrialist Calculator", () => {
  it("tous les nœuds et toutes les liaisons arrivent, rien d'inconnu", () => {
    expect(imp.unknown).toEqual([]);
    expect(imp.graph.nodes).toHaveLength(jolly.data.nodes.length);
    expect(imp.droppedEdges).toBe(0);
    // La boucle de la Coke Production sur elle-même est dans le nœud (recette nette) : une liaison de moins.
    expect(imp.graph.edges).toHaveLength(jolly.data.edges.length - 1);
    expect(imp.lostSettings).toEqual([]);
    expect(imp.graph.target?.item).toBe("coal");
  });

  it("chaque nœud donne les débits de leur capture", () => {
    // Chemical Plant à 120 % d'efficacité : 16,67 argon, chlore, hydrogène et 8,33 eau distillée pour 10 HCl.
    expect(node("hcl").recipeId).toBe("chemical_plant_15~v100e120");
    for (const item of ["argon", "chlorine", "hydrogen"]) expect(rate("hcl", "ins", item)).toBeCloseTo(16.6667, 3);
    expect(rate("hcl", "ins", "distilled-water")).toBeCloseTo(8.3333, 3);
    expect(rate("hcl", "outs", "hydrochloric-acid")).toBeCloseTo(10, 6);
    // Mineshaft Drill à 6000 m, tête en acier, HCl : 352 Coal/s sur 7,66 machines.
    expect(node("msd").recipeId).toBe("mineshaft_drill@6000~steel.hydrochloric.0");
    expect(rate("msd", "outs", "coal")).toBeCloseTo(352, 0);
    // Tree Farm de 50 arbres, 24 arroseurs : 23,76 eau/s, 0,2757 bûche/s (leur pousse à pollution 10 % : 362,7 s ; la
    // nôtre 363 s).
    expect(rate("farm", "ins", "water")).toBeCloseTo(23.76, 2);
    expect(rate("farm", "outs", "oak-log")).toBeCloseTo(0.2757, 3);
    // Air Separation Unit : un nœud comme les autres.
    expect(node("asu").recipeId).toBe("air_separation_unit_01");
  });

  it("les réglages restent sur les nœuds et repartent à l'export", () => {
    const ex = exportPollywrath(imp.graph, imp.data, map, { name: imp.name, now: 1_700_000_000_000, ...ctx });
    expect(ex.missing).toEqual([]);
    expect(ex.droppedEdges).toBe(0);
    // Leurs liaisons, boucle comprise, aux mêmes rangs.
    const key = (e: { source: string; sourceIndex: number; target: string; targetIndex: number }, pos: (id: string) => string) => `${pos(e.source)}:${e.sourceIndex}>${pos(e.target)}:${e.targetIndex}`;
    const posOf = (nodes: readonly { id: string; position?: { x: number; y: number } }[]) => (id: string) => { const p = nodes.find((n) => n.id === id)!.position!; return `${p.x},${p.y}`; };
    expect(ex.save.data.edges.map((e) => key(e, posOf(ex.save.data.nodes))).sort()).toEqual(jolly.data.edges.map((e) => key(e, posOf(jolly.data.nodes))).sort());
    const theirs = (id: string) => jolly.data.nodes.find((n) => n.id === id)!;
    for (const id of ["hcl", "msd", "farm"]) {
      const out = ex.save.data.nodes.find((n) => n.type === "recipe" && n.position.x === theirs(id).position.x && n.position.y === theirs(id).position.y)!;
      expect(out).toMatchObject({ recipeId: theirs(id).recipeId, settings: theirs(id).settings });
      expect((out as { machineCount: number }).machineCount).toBeCloseTo(theirs(id).machineCount, 9);
    }
    // Relu chez nous : le même graphe.
    const back = pollywrathToGraph(JSON.parse(JSON.stringify(ex.save)), data, map, { world, ...ctx })!;
    expect(back.graph).toEqual(imp.graph);
  });

  it("le plan importé (onglet Plan) compte les mêmes recettes", () => {
    const res = parsePollywrathSave(jolly, data, map as unknown as PollywrathMap, "jolly.json", ctx);
    expect(res.graph?.recipes).toEqual(expect.arrayContaining(["chemical_plant_15~v100e120", "mineshaft_drill@6000~steel.hydrochloric.0", "air_separation_unit_01"]));
    expect(res.graph!.recipes.some((r) => r.startsWith("tree_01~"))).toBe(true);
  });
});

describe("recettes spéciales : réglages", () => {
  it("une variante ne sert qu'au plan qui l'impose, jamais à une proposition", () => {
    const player = { unlocked: new Set(imp.data.nodes.keys()), pollutionPct: 0 };
    const free = solve(imp.data, player, { item: "hydrochloric-acid", ratePerMin: 600, criterion: "machines", tiers: false });
    expect(free.steps.some((x) => x.recipeId.includes("~"))).toBe(false);
    const only = solve(imp.data, player, { item: "hydrochloric-acid", ratePerMin: 600, criterion: "machines", tiers: false, onlyRecipes: ["chemical_plant_15~v100e120"] });
    expect(only.steps.find((x) => x.item === "hydrochloric-acid")?.recipeId).toBe("chemical_plant_15~v100e120");
  });

  it("Chemical Plant : multiplicateurs par paliers de 5 % (data/interfaces.json, chemical-plant)", () => {
    expect(chemicalPlantFactors(100, 100)).toEqual({ inputs: 1, outputs: 1, energy: 1 });
    expect(chemicalPlantFactors(200, 100)).toMatchObject({ inputs: 2, outputs: 2, energy: 3 });
    expect(chemicalPlantFactors(50, 80).inputs).toBeCloseTo(0.5 * 1.25, 9);
    expect(chemicalPlantFactors(100, 120).inputs).toBeCloseTo(5 / 6, 9);
  });

  it("température : à la valeur par défaut, la recette du wiki ; autrement, à vérifier", () => {
    const a = data.recipes.get("alloyer_01")!;
    const hot = variantRecipe(data, "alloyer_01~t500")!;
    expect(hot.durationS! / a.durationS!).toBeCloseTo(Math.max(2, 40 / 6) / (40 / 4), 9);
    expect(hot.verify.some((v) => (v.detail as { code?: string } | undefined)?.code === "pw.setting")).toBe(true);
  });

  it("doutes décrits en entier ; aux bornes de l'écran données par le wiki, rien à vérifier", () => {
    const pw = (id: string) => variantRecipe(imp.data, id, ctx)!.verify.filter((v) => (v.detail as { code?: string } | undefined)?.code === "pw.setting");
    expect(pw("chemical_plant_15~v100e120")).toEqual([]);
    expect(pw("chemical_plant_15~v200e80")).toEqual([]);
    const mid = pw("chemical_plant_15~v100e110");
    expect(mid).toHaveLength(1);
    expect(mid[0]!.field).toBe("inputs.chlorine");
    for (const id of ["chemical_plant_15~v100e110", "alloyer_01~t250", "industrial_drill_01~t300", "water_treatment_plant_01~t200", "tree_01~f50h2s24"]) {
      const [f] = pw(id);
      expect(f?.help, id).toBeDefined();
      expect(f!.field, id).toMatch(/^(durationS|parts|(inputs|outputs)\.[a-z-]+)$/);
    }
  });

  it("aller-retour des identifiants : notre variante → leur recette et leurs réglages", () => {
    expect(specialFor("chemical_plant_05~v150e90")).toEqual({ theirId: "r_chemical_plant_05", settings: { speed_factor: 150, efficiency_factor: 90 } });
    expect(specialFor("industrial_firebox_10")).toEqual({ theirId: "r_industrial_firebox_03", settings: { fuel_type: "Coal" } });
    expect(specialFor("mineshaft_drill@1500~copper.water.1")).toEqual({ theirId: "r_mineshaft_drill_01", settings: { depth: 1500, drill_head: "copper", acid_type: "water", has_machine_oil: "Yes" } });
  });
});
