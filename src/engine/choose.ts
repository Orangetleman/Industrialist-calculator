// Choix de la recette pour chaque item, selon le critère d'optimisation.
// Coût estimé pour 1 unité/min de l'item, par point fixe (type Bellman-Ford) : les boucles ne font pas exploser le calcul.

import type { GameData } from "./data.ts";
import { asuResidue, DEFAULT_POLLUTION, logsMultiplier, TREE_SCRUBBER_RECIPE, treeScrubberPollution, treeScrubberResidue } from "./game-settings.ts";
import { machineAllowed, recipeAllowed, type AllowedFn, type MachineFilter } from "./machine-filter.ts";
import { treeGrowthSeconds, type TreeGrowthResult } from "./pollution.ts";
import type { Machine, Recipe, VerifyFlag } from "./types.ts";
import { machineAccess, type MachineAccess, type Progress } from "./unlock.ts";
import { msg, type Message } from "./message.ts";

/** Critères d’optimisation. « pollution » et « cost » ne sont traités que par le simplexe (moteur v2). */
export type Criterion = "machines" | "energy" | "raw" | "steps" | "pollution" | "cost" | "area";

export type ChoiceOptions = {
  criterion: Criterion;
  /** Critères suivants, dans l'ordre : ils départagent ce qui est égal sur le premier. */
  then?: Criterion[];
  /** Recettes imposées : itemId → recipeId. */
  forced: Record<string, string>;
  /** Accepter les recettes « à vérifier » (valeurs variables ou manquantes) dans le choix automatique. */
  useUnverified: boolean;
  pollutionPct: number | null;
  /** Mois (1 à 12) et Igloo Farm Controller : bûches de l'hiver (S50). */
  month?: number | null;
  igloo?: boolean;
  /** Filtre de machines du plan (S9) : les recettes des machines écartées ne sont plus candidates. */
  machines?: MachineFilter | null;
  /** Variantes réglées d'un graphe importé (« base~réglage », pollywrath-special.ts) permises ; les autres sont écartées. */
  variants?: ReadonlySet<string> | null;
  /** Recettes laissées de côté par le choix automatique ; elles restent proposées au joueur (cryogénie, solve.ts). */
  avoid?: ReadonlySet<string> | null;
};

/** Recette évaluée dans le contexte du joueur (durée des arbres selon la pollution…). */
export type EffRecipe = {
  recipe: Recipe;
  machine: Machine | undefined;
  durationS: number | null;
  /** Bilan net par cycle : > 0 produit, < 0 consommé ; null = inconnu. */
  net: Record<string, number | null>;
  /** Drapeaux qui empêchent un choix automatique (sauf option activée). */
  blocking: VerifyFlag[];
  growth?: TreeGrowthResult;
};

export type Cost = {
  /** Nombre d'items de la chaîne sans recette utilisable. */
  unresolved: number;
  machines: number;
  energy: number;
  energyUnknown: number;
  raw: number;
  /** Nombre d'étapes (recettes) de la chaîne, partages comptés plusieurs fois. */
  steps: number;
};

export type CandidateStatus = "ok" | "forcée" | "verrouillée" | "à vérifier" | "incalculable" | "boucle" | "écartée";
export type Candidate = {
  recipeId: string;
  machine: string;
  status: CandidateStatus;
  access?: MachineAccess;
  flags?: VerifyFlag[];
  cycle?: string[];
  cost?: Cost;
};

export type LeafReason = "verrouillé" | "aucune recette" | "seulement à vérifier" | "incalculable" | "boucle" | "machine écartée";

export type Choice = {
  item: string;
  /** Recette retenue ; null = item non produit (feuille). */
  eff: EffRecipe | null;
  forced: boolean;
  cost: Cost;
  leafReason?: LeafReason;
  candidates: Candidate[];
};

const BLOCKING_REASONS = new Set(["manquant", "variable"]);
const isQuantityField = (f: string) => f === "durationS" || f === "outputs" || f.startsWith("inputs.") || f.startsWith("outputs.");

export function evalRecipe(data: GameData, recipe: Recipe, pollutionPct: number | null, season: { month?: number | null; igloo?: boolean } = {}): EffRecipe {
  const machine = data.machines.get(recipe.machine);
  // Réglages de partie (S50) : la pollution et le mois fixent ces quantités.
  const world = pollutionPct ?? DEFAULT_POLLUTION;
  const byPollution = recipe.verify.find((f) => f.mode === "world_pollution");
  if (byPollution && recipe.outputs.residue === null) {
    // La quantité est connue : la recette n'attend plus « valeurs à vérifier » (POL-14).
    recipe = { ...recipe, outputs: { ...recipe.outputs, residue: asuResidue(world) }, verify: recipe.verify.filter((f) => f !== byPollution) };
  }
  if (recipe.id === TREE_SCRUBBER_RECIPE) recipe = { ...recipe, outputs: { residue: treeScrubberResidue(world) }, pollutionPerHour: treeScrubberPollution(world) };
  const logs = recipe.outputs["oak-log"];
  const mult = logsMultiplier(season.month, season.igloo);
  if (recipe.durationByPollution && mult !== 1 && logs) recipe = { ...recipe, outputs: { ...recipe.outputs, "oak-log": logs * mult } };
  let durationS = recipe.durationS;
  let growth: TreeGrowthResult | undefined;
  if (recipe.durationByPollution) {
    growth = treeGrowthSeconds(data.treeGrowth, pollutionPct);
    if (Number.isFinite(growth.seconds)) durationS = growth.seconds;
  }
  // Ferme d'arbres (S13) : eau des arroseurs pendant la pousse, électricité d'une coupe par cycle.
  if (recipe.farm && durationS !== null && durationS > 0) {
    const f = recipe.farm;
    recipe = {
      ...recipe,
      inputs: { ...recipe.inputs, [f.waterItem]: (recipe.inputs[f.waterItem] ?? 0) + f.waterLpsPerTree * durationS },
      energyMFps: (recipe.energyMFps ?? 0) + f.energyPerCutMF / durationS,
    };
  }
  const net: Record<string, number | null> = {};
  for (const k of new Set([...Object.keys(recipe.inputs), ...Object.keys(recipe.outputs)])) {
    const o = Object.hasOwn(recipe.outputs, k) ? recipe.outputs[k]! : 0;
    const i = Object.hasOwn(recipe.inputs, k) ? recipe.inputs[k]! : 0;
    net[k] = o === null || i === null ? null : o - i;
  }
  const blocking = recipe.verify.filter((f) => BLOCKING_REASONS.has(f.reason) && isQuantityField(f.field));
  return { recipe, machine, durationS, net, blocking, ...(growth ? { growth } : {}) };
}

/** Débit d'une machine pour un item, en /min ; null si incalculable. */
export function ratePerMachine(eff: EffRecipe, item: string): number | null {
  const n = eff.net[item];
  if (eff.durationS === null || !(eff.durationS > 0) || n === null || n === undefined || n <= 0) return null;
  return (n / eff.durationS) * 60;
}

export function isCalculable(eff: EffRecipe, item: string): boolean {
  return ratePerMachine(eff, item) !== null && Object.values(eff.net).every((v) => v !== null);
}

const ZERO: Cost = { unresolved: 0, machines: 0, energy: 0, energyUnknown: 0, raw: 0, steps: 0 };
const LEAF: Cost = { unresolved: 1, machines: 0, energy: 0, energyUnknown: 0, raw: 1, steps: 0 };
const EPS = 1e-9;
const same = (a: number, b: number) => Math.abs(a - b) <= EPS * Math.max(1, Math.abs(a), Math.abs(b));

function metric(c: Cost, k: Criterion): number {
  // pollution et coût : le choix heuristique se rabat sur le nombre de machines.
  return k === "energy" ? c.energy : k === "steps" ? c.steps : k === "raw" ? c.raw : c.machines;
}

/** Surface au sol d'une machine (cases) ; null si inconnue. */
export function machineArea(m: Machine | undefined): number | null {
  return m?.size ? m.size.w * m.size.l : null;
}

/**
 * Ordre de départage : le critère, ceux choisis ensuite par le joueur, puis l'ordre habituel (la
 * machine la plus petite au sol d'abord, décision Q2 ; puis machines, énergie, matières, étapes).
 */
export function tieOrder(criterion: Criterion, then: Criterion[] = []): Criterion[] {
  const out: Criterion[] = [];
  for (const k of [criterion, ...then, "area", "machines", "energy", "raw", "steps"] as Criterion[]) if (!out.includes(k)) out.push(k);
  return out;
}

/** < 0 si a est meilleur que b. */
function compare(a: { cost: Cost; area: number | null; id: string }, b: { cost: Cost; area: number | null; id: string }, criterion: Criterion, then?: Criterion[]): number {
  if (a.cost.unresolved !== b.cost.unresolved) return a.cost.unresolved - b.cost.unresolved;
  if (criterion === "energy" && a.cost.energyUnknown !== b.cost.energyUnknown) return a.cost.energyUnknown - b.cost.energyUnknown;
  for (const k of tieOrder(criterion, then)) {
    if (k === "area") {
      if (a.area === b.area) continue;
      if (a.area === null) return 1;
      if (b.area === null) return -1;
      if (!same(a.area, b.area)) return a.area - b.area;
      continue;
    }
    const x = metric(a.cost, k);
    const y = metric(b.cost, k);
    if (!same(x, y)) return x - y;
  }
  return a.id.localeCompare(b.id);
}

/** a strictement meilleur que b, sans les départages (taille, id). */
function strictlyBetter(a: Cost, b: Cost, criterion: Criterion, then?: Criterion[]): boolean {
  if (a.unresolved !== b.unresolved) return a.unresolved < b.unresolved;
  if (criterion === "energy" && a.energyUnknown !== b.energyUnknown) return a.energyUnknown < b.energyUnknown;
  for (const k of tieOrder(criterion, then).filter((x) => x !== "area")) {
    const x = metric(a, k);
    const y = metric(b, k);
    if (!same(x, y)) return x < y;
  }
  return false;
}

function sameCost(a: Cost, b: Cost): boolean {
  return a.unresolved === b.unresolved && a.energyUnknown === b.energyUnknown && same(a.machines, b.machines) && same(a.energy, b.energy) && same(a.raw, b.raw) && same(a.steps, b.steps);
}

/** Recette candidate déjà filtrée (verrou, à vérifier, calculabilité). */
type Usable = { eff: EffRecipe; forced: boolean; access: MachineAccess; inputs: [string, number][] };
type Pre = { usable: Usable[]; rejected: Candidate[]; forced: boolean; recipes: Recipe[] };
type Entry = { eff: EffRecipe; cost: Cost; area: number | null; id: string; forced: boolean };

/**
 * Choix des recettes pour une résolution (options et progression fixées).
 *
 * Algorithme : coût de chaque item = min sur ses recettes utilisables de
 * (machines/énergie/matières de l'étape + Σ quantité × coût de l'entrée).
 * On part de « coût inconnu » partout et on relâche jusqu'à stabilité : les coûts
 * ne font que baisser, ce qui converge même en présence de boucles. Un item dont
 * toutes les recettes dépendent d'une boucle sans sortie reçoit ensuite un coût
 * « entrée non résolue » ; la boucle est coupée et signalée par solve().
 */
export class Chooser {
  private readonly choices = new Map<string, Choice>();
  private readonly effMemo = new Map<string, EffRecipe>();
  private readonly preMemo = new Map<string, Pre>();
  readonly invalidForced: { item: string; recipeId: string; reason: Message }[] = [];
  readonly notConverged: string[] = [];
  /** Boucles détectées dans les choix et cassées en écartant une recette. */
  readonly brokenLoops: string[][] = [];

  private readonly data: GameData;
  private readonly progress: Progress;
  private readonly opts: ChoiceOptions;
  private readonly allowed: AllowedFn | null;

  constructor(data: GameData, progress: Progress, opts: ChoiceOptions) {
    this.data = data;
    this.progress = progress;
    this.opts = opts;
    this.allowed = machineAllowed(data, opts.machines);
  }

  /** Recette permise par le filtre de machines du plan (S9). */
  allowedRecipe(recipe: Recipe): boolean {
    // Une variante réglée ne sert qu'au plan qui l'impose (graphe importé), jamais à une proposition.
    if (recipe.id.includes("~") && !this.opts.variants?.has(recipe.id)) return false;
    return recipeAllowed(this.allowed, recipe);
  }

  eff(recipe: Recipe): EffRecipe {
    let e = this.effMemo.get(recipe.id);
    if (!e) {
      e = evalRecipe(this.data, recipe, this.opts.pollutionPct, this.opts);
      this.effMemo.set(recipe.id, e);
    }
    return e;
  }

  choose(item: string): Choice {
    if (!this.choices.has(item)) this.compute(item);
    return this.choices.get(item)!;
  }

  /** Recettes utilisables pour produire un item (verrous, recette forcée, « à vérifier » appliqués). */
  usableFor(item: string): EffRecipe[] {
    return this.pre(item).usable.map((u) => u.eff);
  }

  /** Recette utilisable hors de tout item (générateurs : ils ne produisent que de l'énergie). */
  isUsable(recipe: Recipe): boolean {
    const eff = this.eff(recipe);
    if (!(eff.durationS !== null && eff.durationS > 0) || Object.values(eff.net).some((v) => v === null)) return false;
    if (!this.allowedRecipe(recipe)) return false;
    if (!machineAccess(this.data, this.progress, recipe.machine).available) return false;
    // Installation composée : toutes ses machines doivent être débloquées.
    if (recipe.parts?.some((p) => !machineAccess(this.data, this.progress, p.machine).available)) return false;
    return !(eff.blocking.length && !this.opts.useUnverified);
  }

  /** Filtre les recettes d'un item : utilisables, ou rejetées avec la raison. */
  private pre(item: string): Pre {
    const cached = this.preMemo.get(item);
    if (cached) return cached;
    const recipes = this.data.producers.get(item) ?? [];
    const forcedId = this.opts.forced[item];
    const forcedRecipe = forcedId ? this.data.recipes.get(forcedId) : undefined;
    if (forcedId && (!forcedRecipe || !recipes.includes(forcedRecipe))) {
      this.invalidForced.push({ item, recipeId: forcedId, reason: msg(forcedRecipe ? "forced.notProducing" : "forced.unknown") });
    } else if (forcedRecipe && !this.allowedRecipe(forcedRecipe)) {
      this.invalidForced.push({ item, recipeId: forcedId!, reason: msg("forced.excluded") });
    }
    const forcedValid = !!forcedRecipe && recipes.includes(forcedRecipe) && this.allowedRecipe(forcedRecipe);
    const usable: Usable[] = [];
    const rejected: Candidate[] = [];
    for (const r of recipes) {
      const eff = this.eff(r);
      const access = machineAccess(this.data, this.progress, r.machine);
      const base = { recipeId: r.id, machine: r.machine };
      const isForced = forcedRecipe === r;
      if (!isCalculable(eff, item)) {
        rejected.push({ ...base, status: "incalculable", flags: r.verify });
        continue;
      }
      if (!this.allowedRecipe(r)) {
        rejected.push({ ...base, status: "écartée" });
        continue;
      }
      if (forcedValid && !isForced) {
        // Une recette forcée calculable remplace toutes les autres.
        if (isCalculable(this.eff(forcedRecipe!), item)) {
          rejected.push({ ...base, status: access.available ? "ok" : "verrouillée", ...(access.available ? {} : { access }) });
          continue;
        }
      }
      if (!isForced) {
        if (!access.available) {
          rejected.push({ ...base, status: "verrouillée", access });
          continue;
        }
        if (eff.blocking.length && !this.opts.useUnverified) {
          rejected.push({ ...base, status: "à vérifier", flags: eff.blocking });
          continue;
        }
        if (this.opts.avoid?.has(r.id)) {
          rejected.push({ ...base, status: "ok" });
          continue;
        }
      }
      usable.push({ eff, forced: isForced, access, inputs: Object.entries(eff.net).flatMap(([k, v]): [string, number][] => (v! < 0 ? [[k, -v!]] : [])) });
    }
    const pre: Pre = { usable, rejected, forced: forcedValid, recipes };
    this.preMemo.set(item, pre);
    return pre;
  }

  private entryFor(u: Usable, item: string, inputCost: (i: string) => Cost | null): Entry | null {
    const eff = u.eff;
    const rate = ratePerMachine(eff, item)!;
    const perUnitMachines = 1 / rate;
    const cost: Cost = { ...ZERO, machines: perUnitMachines, steps: 1 };
    if (eff.recipe.energyMFps === null) cost.energyUnknown++;
    // Énergie consommée seulement, comme l'objectif de l'optimiseur : une boucle qui en produit (eau → vapeur → eau)
    // ferait baisser son propre coût à chaque tour, sans fin (des centaines de rondes, jusqu'à l'infini).
    else cost.energy = Math.max(0, eff.recipe.energyMFps) * perUnitMachines;
    const produced = eff.net[item]!;
    for (const [input, v] of u.inputs) {
      const sub = inputCost(input);
      if (!sub) return null;
      const k = v / produced;
      cost.unresolved += sub.unresolved;
      cost.machines += k * sub.machines;
      cost.energy += k * sub.energy;
      cost.energyUnknown += sub.energyUnknown;
      cost.raw += k * sub.raw;
      cost.steps += sub.steps;
    }
    if (!u.inputs.length) cost.raw = 1;
    const a = machineArea(eff.machine);
    return { eff, cost, area: a === null ? null : a / rate, id: eff.recipe.id, forced: u.forced };
  }

  private compute(root: string): void {
    // 1. Fermeture : items atteignables depuis la racine par des recettes utilisables.
    const items: string[] = [];
    const seen = new Set<string>();
    const stack = [root];
    while (stack.length) {
      const it = stack.pop()!;
      if (seen.has(it) || this.choices.has(it)) continue;
      seen.add(it);
      items.push(it);
      for (const u of this.pre(it).usable) for (const [k] of u.inputs) stack.push(k);
    }

    // 2. Point fixe, puis contrôle : les recettes retenues ne doivent pas former de boucle.
    const banned = new Set<string>(); // "item|recette" interdits pour casser une boucle
    const usable = new Map(items.map((it) => [it, this.pre(it).usable]));
    const usableOf = (it: string) => usable.get(it)!;
    const best = new Map<string, Entry | "feuille">();
    // Objets à réévaluer : ceux dont une entrée a changé de coût depuis leur dernier passage (les autres redonneraient
    // le même résultat). Une boucle qui met des centaines de rondes à se stabiliser ne recalcule plus tout le reste.
    const usedBy = new Map<string, string[]>();
    for (const it of items) for (const k of new Set(usableOf(it).flatMap((u) => u.inputs.map(([i]) => i)))) usedBy.set(k, [...(usedBy.get(k) ?? []), it]);
    const dirty = new Set<string>();
    const setBest = (it: string, e: Entry | "feuille") => {
      best.set(it, e);
      for (const k of usedBy.get(it) ?? []) dirty.add(k);
    };
    const costOf = (i: string): Cost | null => {
      const done = this.choices.get(i);
      if (done) return done.cost;
      const b = best.get(i);
      return b === undefined ? null : b === "feuille" ? LEAF : b.cost;
    };
    const bestEntry = (it: string, lookup: (i: string) => Cost | null): Entry | null => {
      let candidate: Entry | null = null;
      for (const u of usableOf(it)) {
        const e = this.entryFor(u, it, lookup);
        if (e && (!candidate || compare(e, candidate, this.opts.criterion, this.opts.then) < 0)) candidate = e;
      }
      return candidate;
    };
    const relax = (): boolean => {
      const maxRounds = items.length * 4 + 20;
      for (let round = 0; round < maxRounds; round++) {
        let changed = false;
        for (const it of items) {
          if (!dirty.delete(it) || best.get(it) === "feuille") continue;
          const current = best.get(it) as Entry | undefined;
          const candidate = bestEntry(it, costOf);
          if (!candidate) continue;
          if (!current) {
            setBest(it, candidate);
            changed = true;
            continue;
          }
          // Coût actualisé de la recette déjà retenue (ses entrées ont pu baisser).
          const u = usableOf(it).find((x) => x.eff.recipe.id === current.id);
          const refreshed = u ? this.entryFor(u, it, costOf) : null;
          // On ne change de recette que pour un gain réel : les départages (taille, id)
          // ne suffisent pas, sinon une boucle « gratuite » pourrait l'emporter.
          if (candidate.id !== current.id && (!refreshed || strictlyBetter(candidate.cost, refreshed.cost, this.opts.criterion, this.opts.then))) {
            setBest(it, candidate);
            changed = true;
          } else if (refreshed && !sameCost(refreshed.cost, current.cost) && !strictlyBetter(current.cost, refreshed.cost, this.opts.criterion, this.opts.then)) {
            // Les coûts ne font que baisser (principe du point fixe) : une hausse vient d'une boucle, on l'ignore.
            setBest(it, refreshed);
            changed = true;
          }
        }
        if (!changed) return true;
      }
      return false;
    };
    const run = (): boolean => {
      best.clear();
      for (const it of items) dirty.add(it);
      for (const it of items) if (!usableOf(it).length) setBest(it, "feuille");
      let ok = relax();
      const stuck = items.filter((it) => !best.has(it));
      if (stuck.length) {
        // Boucles sans sortie : on évalue ces items en considérant l'entrée bouclée comme non résolue.
        for (const it of stuck) {
          const e = bestEntry(it, (i) => costOf(i) ?? LEAF);
          if (e) setBest(it, e);
        }
        ok = relax() && ok;
      }
      return ok;
    };
    const findCycle = (): string[] | null => {
      const state = new Map<string, 1 | 2>();
      const path: string[] = [];
      const dfs = (it: string): string[] | null => {
        state.set(it, 1);
        path.push(it);
        const b = best.get(it);
        if (b && b !== "feuille") {
          for (const [k, v] of Object.entries(b.eff.net)) {
            if (!(v! < 0) || k === it) continue;
            const s = state.get(k);
            if (s === 1) return path.slice(path.indexOf(k));
            if (!s && best.has(k)) {
              const found = dfs(k);
              if (found) return found;
            }
          }
        }
        path.pop();
        state.set(it, 2);
        return null;
      };
      for (const it of items) if (!state.has(it)) {
        const c = dfs(it);
        if (c) return c;
      }
      return null;
    };

    let converged = run();
    for (let attempt = 0; attempt < 25; attempt++) {
      const cycle = findCycle();
      if (!cycle) break;
      // Casse la boucle là où ça coûte le moins : recette remplacée par une alternative hors boucle.
      const inCycle = new Set(cycle);
      let ban: { key: string; delta: number } | null = null;
      for (const it of cycle) {
        const cur = best.get(it) as Entry;
        // Jamais la recette forcée ni celle de l'item demandé : solve() coupera et signalera la boucle.
        if (cur.forced || it === root) continue;
        let delta = Infinity;
        for (const u of usableOf(it)) {
          if (u.eff.recipe.id === cur.id) continue;
          if (Object.entries(u.eff.net).some(([k, v]) => v! < 0 && inCycle.has(k))) continue;
          const e = this.entryFor(u, it, (i) => costOf(i) ?? LEAF);
          if (e) delta = Math.min(delta, (e.cost.unresolved - cur.cost.unresolved) * 1e12 + metric(e.cost, this.opts.criterion) - metric(cur.cost, this.opts.criterion));
        }
        if (!ban || delta < ban.delta) ban = { key: `${it}|${cur.id}`, delta };
      }
      if (!ban) break;
      banned.add(ban.key);
      const [bannedItem] = ban.key.split("|") as [string];
      usable.set(bannedItem, usableOf(bannedItem).filter((u) => !banned.has(`${bannedItem}|${u.eff.recipe.id}`)));
      this.brokenLoops.push(cycle);
      converged = run() && converged;
    }
    if (!converged) this.notConverged.push(root);

    // 3. Choix finaux et liste des candidates (avec leur coût final).
    for (const it of items) {
      const pre = this.pre(it);
      const b = best.get(it);
      const candidates: Candidate[] = [];
      for (const u of pre.usable) {
        if (banned.has(`${it}|${u.eff.recipe.id}`)) {
          candidates.push({ recipeId: u.eff.recipe.id, machine: u.eff.recipe.machine, status: "boucle" });
          continue;
        }
        const e = this.entryFor(u, it, (i) => costOf(i) ?? LEAF);
        candidates.push({
          recipeId: u.eff.recipe.id,
          machine: u.eff.recipe.machine,
          status: u.forced ? "forcée" : "ok",
          ...(e ? { cost: e.cost } : {}),
          ...(u.access.available ? {} : { access: u.access }),
          ...(u.eff.blocking.length ? { flags: u.eff.blocking } : {}),
        });
      }
      candidates.push(...pre.rejected);
      if (b && b !== "feuille") {
        this.choices.set(it, { item: it, eff: b.eff, forced: b.forced, cost: b.cost, candidates });
        continue;
      }
      const reason: LeafReason = !pre.recipes.length
        ? "aucune recette"
        : !pre.usable.length && pre.rejected.some((c) => c.status === "écartée")
          ? "machine écartée"
          : pre.rejected.some((c) => c.status === "à vérifier")
            ? "seulement à vérifier"
            : pre.rejected.some((c) => c.status === "verrouillée")
              ? "verrouillé"
              : pre.usable.length
                ? "boucle"
                : "incalculable";
      this.choices.set(it, { item: it, eff: null, forced: pre.forced, cost: LEAF, leafReason: reason, candidates });
    }
  }
}

