// Moteur v2 : du modèle de flux au programme linéaire, puis optimisation par niveaux.
//
// Variables : machines par recette (fractionnaires), manques (imports pénalisés), ventes et
// dépôts (objectif argent). Contraintes : bilan de chaque item (production ≥ consommation +
// demande ; l'excédent est un surplus), énergie (autonomie), pollution maximale, budget.
// Niveaux (départages identiques au moteur v1) :
//   1. le moins de manques possible ;
//   2. le critère choisi ;
//   3. la plus petite surface au sol (taille inconnue en dernier) ;
//   4. les autres critères : machines, énergie, matières premières.

import { solveLexicographic, solveLP, type LP, type Row, type Term } from "./lp.ts";
import { tieOrder, type Criterion } from "./choose.ts";
import type { FlowModel } from "./resources.ts";

export type OptimizeRequest = {
  criterion: Criterion;
  /** Critères suivants, dans l'ordre : ils départagent les solutions égales sur le premier. */
  then?: Criterion[];
  /** Demande par item (/min) : la cible en mode objet. */
  demand: Map<string, number>;
  /** Objectif argent ($/min) ; null en mode objet. */
  moneyPerMin: number | null;
  selfPowered: boolean;
  /** Objectif énergie : puissance nette à fournir en plus de la consommation de la chaîne (MF/s). */
  energyTarget?: number;
  maxPollution: number | null;
  budget: number | null;
  /** Production déjà en place chez le joueur (/min par item) : source gratuite, plafonnée. */
  existing?: Map<string, number>;
  /** Recettes du choix heuristique (moteur v1) : une solution candidate de plus. */
  preferred?: Set<string>;
  /**
   * Groupes de recettes qui sont des réglages d'une même machine (Mineshaft Drill : une recette par profondeur). Le
   * plan essaie aussi chaque réglage seul : un réglage unique s'arrondit souvent mieux qu'un mélange.
   */
  variants?: string[][];
  /** Recettes imposées (machines fixées, graphe) : ne pas essayer de plan sans l'une d'elles (étape 5). */
  keepRecipes?: boolean;
  /** false : sans la recherche coûteuse de l'étape 6 (calculs intermédiaires qui ne comptent que des machines fractionnaires). */
  roundingSearch?: boolean;
  /** false : sans la recherche de proche en proche de l'étape 7 (objectif recherche : beaucoup de plans à comparer). */
  localSearch?: boolean;
  /** Seulement le simplexe, machines fractionnaires : coût d'une unité (recherche des stations), sans plan entier. */
  fractional?: boolean;
};

export type OptimizeResult = {
  status: "ok" | "échec";
  /** Machines (fractionnaires) par recette utilisée. */
  machines: Map<string, number>;
  imports: Map<string, number>;
  energyImport: number;
  sells: Map<string, number>;
  /** Production existante utilisée (/min par item). */
  supplies: Map<string, number>;
  depots: Map<string, number>;
  /** Contraintes impossibles à tenir sans manque supplémentaire ; le plan est calculé sans elles. */
  impossible: { pollution?: number; budget?: number };
  iterations: number;
  /**
   * Critère « place » : les deux meilleurs autres plans essayés (recettes utilisées, total entier du critère), à 20 %
   * au plus du plan retenu. Le site dessine leur plan de pose pour comparer la surface réelle (retours du 2026-12-13).
   */
  alternatives?: { recipes: string[]; value: number }[];
};

const TARGET_PENALTY = 1000;
const ENERGY_PENALTY = 1e-3; // par MF/s manquant
// Étape 7, choix du site (mesurés sur 17 objets et 3 critères le 2026-12-16 : environ 0,15 s de plus par plan) : nombre
// d'essais, rondes par essai, et écart au meilleur plan (5 %) sous lequel un essai mérite l'élagage.
const LOCAL_TRIES = 40;
const LOCAL_ROUNDS = 2;
const LOCAL_NEAR = 1.05;
const UNKNOWN_AREA = 1e4; // surface d'une machine de taille inconnue : départage en dernier

type Built = {
  lp: LP;
  imports: { item: string; col: number }[];
  energyCol: number;
  sells: { item: string; col: number }[];
  supplies: { item: string; col: number }[];
  depots: { id: string; col: number }[];
  objectives: Record<"imports" | Criterion | "area", Term[]>;
  pollutionRow: Row | null;
  budgetRow: Row | null;
};

export function build(model: FlowModel, req: OptimizeRequest, loopImports: boolean): Built {
  const R = model.recipes;
  let n = R.length;
  const consumed = new Set<string>();
  for (const p of R) for (const [k, v] of Object.entries(p.perMin)) if (v < 0) consumed.add(k);
  const needs = [...model.items].filter((i) => consumed.has(i) || (req.demand.get(i) ?? 0) > 0).sort();
  const imports = needs.filter((i) => loopImports || model.leaves.has(i)).map((item) => ({ item, col: n++ }));
  const supplies = [...(req.existing ?? [])].filter(([item, v]) => v > 0 && model.items.has(item)).sort(([a], [b]) => a.localeCompare(b)).map(([item]) => ({ item, col: n++ }));
  const energyCol = req.selfPowered ? n++ : -1;
  const sells = req.moneyPerMin !== null ? [...model.sellable.keys()].sort().map((item) => ({ item, col: n++ })) : [];
  const depots = req.moneyPerMin !== null ? model.depots.map((d) => ({ id: d.id, col: n++ })) : [];

  const rowsOf = new Map<string, Term[]>();
  const termsFor = (item: string) => {
    let t = rowsOf.get(item);
    if (!t) rowsOf.set(item, (t = []));
    return t;
  };
  R.forEach((p, j) => {
    for (const [k, v] of Object.entries(p.perMin)) termsFor(k).push([j, v]);
  });
  for (const im of imports) termsFor(im.item).push([im.col, 1]);
  for (const s of sells) termsFor(s.item).push([s.col, -1]);
  for (const s of supplies) termsFor(s.item).push([s.col, 1]);
  const rows: Row[] = [];
  for (const [item, terms] of [...rowsOf].sort(([a], [b]) => a.localeCompare(b))) {
    const d = req.demand.get(item) ?? 0;
    if (d <= 0 && !terms.some(([, v]) => v < 0)) continue; // seulement produit : surplus libre
    rows.push({ terms, op: ">=", rhs: d });
  }
  for (const [item, d] of req.demand) if (d > 0 && !rowsOf.has(item)) rows.push({ terms: imports.filter((i) => i.item === item).map((i) => [i.col, 1]), op: ">=", rhs: d });

  if (req.selfPowered) {
    const t: Term[] = [];
    R.forEach((p, j) => {
      if (p.energy) t.push([j, -p.energy]);
    });
    t.push([energyCol, 1]);
    rows.push({ terms: t, op: ">=", rhs: req.energyTarget ?? 0 });
  }
  if (req.moneyPerMin !== null) {
    rows.push({ terms: sells.map((s) => [s.col, model.sellable.get(s.item)!]), op: ">=", rhs: req.moneyPerMin });
    rows.push({
      terms: [...sells.map((s): Term => [s.col, 1]), ...depots.map((d, k): Term => [d.col, -model.depots[k]!.itemsPerMin])],
      op: "<=",
      rhs: 0,
    });
  }
  const pollutionTerms: Term[] = [];
  const costTerms: Term[] = [];
  R.forEach((p, j) => {
    if (p.pollution) pollutionTerms.push([j, p.pollution]);
    if (p.cost) costTerms.push([j, p.cost]);
  });
  depots.forEach((d, k) => {
    const c = model.depots[k]!.cost;
    if (c) costTerms.push([d.col, c]);
  });
  const pollutionRow: Row | null = req.maxPollution !== null ? { terms: pollutionTerms, op: "<=", rhs: req.maxPollution } : null;
  const budgetRow: Row | null = req.budget !== null ? { terms: costTerms, op: "<=", rhs: req.budget } : null;

  const machinesObj: Term[] = [...R.map((p, j): Term => [j, p.units]), ...depots.map((d): Term => [d.col, 1])];
  // Avec des Scrubbers, « moins de pollution » s'arrête à zéro (sinon : Scrubbers à l'infini).
  if ((req.criterion === "pollution" || req.then?.includes("pollution")) && pollutionTerms.some(([, v]) => v < 0)) rows.push({ terms: pollutionTerms, op: ">=", rhs: 0 });
  const objectives: Built["objectives"] = {
    imports: [
      ...imports.map((im): Term => [im.col, (req.demand.get(im.item) ?? 0) > 0 ? TARGET_PENALTY : 1]),
      ...(energyCol >= 0 ? [[energyCol, ENERGY_PENALTY] as Term] : []),
    ],
    machines: machinesObj,
    steps: machinesObj,
    energy: R.flatMap((p, j): Term[] => (p.energy && p.energy > 0 ? [[j, p.energy]] : [])),
    raw: R.flatMap((p, j): Term[] => (p.isRaw ? [[j, Object.values(p.perMin).reduce((s, v) => s + Math.max(0, v), 0)]] : [])),
    pollution: pollutionTerms,
    cost: costTerms,
    area: [
      ...R.map((p, j): Term => [j, p.area ?? UNKNOWN_AREA]),
      ...depots.map((d, k): Term => [d.col, model.depots[k]!.area ?? UNKNOWN_AREA]),
    ],
  };
  // Production existante : au plus ce que le joueur a déjà, sans coût (elle est construite).
  for (const s of supplies) rows.push({ terms: [[s.col, 1]], op: "<=", rhs: req.existing!.get(s.item)! });
  return { lp: { nVars: n, rows }, imports, energyCol, sells, supplies, depots, objectives, pollutionRow, budgetRow };
}

/** Niveaux d'optimisation : les manques, le critère, ceux choisis ensuite, puis l'ordre habituel. */
function levels(b: Built, criterion: Criterion, then: Criterion[] = []): Term[][] {
  const out: Term[][] = [];
  if (b.objectives.imports.length) out.push(b.objectives.imports);
  // « Étapes » se compte comme les machines une fois les recettes choisies.
  const keys = tieOrder(criterion, then).map((k) => (k === "steps" ? "machines" : k));
  for (const k of [...new Set(keys)]) out.push(b.objectives[k]);
  return out.filter((t) => t.length);
}

const withRows = (b: Built, extra: (Row | null)[]): LP => ({ nVars: b.lp.nVars, rows: [...b.lp.rows, ...extra.filter((r): r is Row => !!r)] });

export function optimize(model: FlowModel, req: OptimizeRequest): OptimizeResult {
  let iterations = 0;
  // 1. La chaîne elle-même : manques seulement là où rien n'est productible ; sinon une boucle
  //    sans source oblige à autoriser un manque sur les items bouclés.
  let b = build(model, req, false);
  let base = solveLP(b.lp, b.objectives.imports.length ? b.objectives.imports : [[0, 0]]);
  iterations += base.iterations;
  if (base.status !== "optimal") {
    b = build(model, req, true);
    base = solveLP(b.lp, b.objectives.imports.length ? b.objectives.imports : [[0, 0]]);
    iterations += base.iterations;
  }
  const fail = (): OptimizeResult => ({ status: "échec", machines: new Map(), imports: new Map(), energyImport: 0, sells: new Map(), supplies: new Map(), depots: new Map(), impossible: {}, iterations });
  if (base.status !== "optimal") return fail();
  const importsFloor = b.objectives.imports.length ? base.value : 0;
  const noExtraImports: Row | null = b.objectives.imports.length ? { terms: b.objectives.imports, op: "<=", rhs: importsFloor + 1e-7 * Math.max(1, Math.abs(importsFloor)) } : null;

  // 2. Contraintes du joueur (pollution maximale, budget), sans manque supplémentaire.
  const impossible: OptimizeResult["impossible"] = {};
  let constraints = [b.pollutionRow, b.budgetRow];
  if (b.pollutionRow || b.budgetRow) {
    const probe = solveLP(withRows(b, [noExtraImports, ...constraints]), [[0, 0]]);
    iterations += probe.iterations;
    if (probe.status !== "optimal") {
      // Ce qui est atteignable au mieux, contrainte par contrainte.
      const best = (terms: Term[]) => {
        const r = solveLP(withRows(b, [noExtraImports]), terms.length ? terms : [[0, 0]]);
        iterations += r.iterations;
        return r.status === "optimal" ? r.value : NaN;
      };
      if (b.pollutionRow && solveLP(withRows(b, [noExtraImports, b.pollutionRow]), [[0, 0]]).status !== "optimal") impossible.pollution = best(b.objectives.pollution);
      if (b.budgetRow && solveLP(withRows(b, [noExtraImports, b.budgetRow]), [[0, 0]]).status !== "optimal") impossible.budget = best(b.objectives.cost);
      if (impossible.pollution === undefined && impossible.budget === undefined) impossible.budget = best(b.objectives.cost); // les deux ensemble
      constraints = [impossible.pollution === undefined ? b.pollutionRow : null, impossible.budget === undefined ? b.budgetRow : null];
      if (solveLP(withRows(b, [noExtraImports, ...constraints]), [[0, 0]]).status !== "optimal") constraints = [];
    }
  }

  // 3. Optimisation par niveaux, sur un ensemble de variables autorisées.
  const full = withRows(b, constraints);
  const lv = levels(b, req.criterion, req.then);
  const nR = model.recipes.length;
  const hasImports = b.objectives.imports.length > 0;
  // Niveau du critère, dont les coefficients peuvent être multipliés recette par recette (étape 6).
  const critLevel = lv.indexOf(b.objectives[req.criterion === "steps" ? "machines" : req.criterion]);
  // Recettes écartées d'avance : sans elles, un objet demandé peut ne plus avoir de producteur du tout. On le voit sans
  // simplexe (plus de la moitié des essais de l'élagage sont dans ce cas).
  const ids = new Map([...model.items].map((i, k) => [i, k]));
  const idOf = (i: string) => ids.get(i) ?? (ids.set(i, ids.size), ids.size - 1);
  const flows = model.recipes.map((p) => {
    const e = Object.entries(p.perMin);
    return { ins: e.filter(([, v]) => v < 0).map(([k]) => idOf(k)), outs: e.filter(([, v]) => v > 0).map(([k]) => idOf(k)) };
  });
  const free = new Set([...b.imports, ...b.supplies].map((i) => idOf(i.item)));
  const wanted = [...req.demand].filter(([, v]) => v > 0).map(([k]) => idOf(k));
  const eaters: number[][] = Array.from({ length: ids.size }, () => []);
  flows.forEach((f, j) => f.ins.forEach((k) => eaters[k]!.push(j)));
  /** Faux si un objet demandé n'a plus aucune voie (une recette dont une entrée n'a plus de producteur ne tourne pas). */
  const reachable = (on: boolean[]): boolean => {
    const makers = new Int32Array(ids.size);
    const alive = flows.map((_, j) => on[j]!);
    flows.forEach((f, j) => alive[j] && f.outs.forEach((k) => makers[k]!++));
    const stack: number[] = [];
    for (let k = 0; k < makers.length; k++) if (!makers[k] && !free.has(k)) stack.push(k);
    while (stack.length)
      for (const j of eaters[stack.pop()!]!) {
        if (!alive[j]) continue;
        alive[j] = false;
        for (const k of flows[j]!.outs) if (--makers[k]! === 0 && !free.has(k)) stack.push(k);
      }
    return wanted.every((k) => makers[k]! > 0 || free.has(k));
  };
  /** Simplexes déjà faits pour ce plan : mêmes recettes permises, mêmes coefficients → même réponse. */
  const memo = new Map<string, number[] | null>();
  const solveOn = (allowed: (j: number) => boolean, scale?: Map<number, number>): number[] | null => {
    const on = Array.from({ length: full.nVars }, (_, j) => allowed(j));
    let key = "";
    for (let j = 0; j < on.length; j++) key += on[j] ? "1" : "0";
    if (scale) for (const [j, v] of [...scale].sort((p, q) => p[0] - q[0])) if (on[j]) key += `;${j}=${v}`;
    let r = memo.get(key);
    if (r === undefined) memo.set(key, (r = reachable(on) ? solveWith((j) => on[j]!, scale) : null));
    return r;
  };
  const solveWith = (allowed: (j: number) => boolean, scale?: Map<number, number>): number[] | null => {
    const lp: LP = { nVars: full.nVars, rows: full.rows.map((r) => ({ ...r, terms: r.terms.filter(([j]) => allowed(j)) })) };
    const objs = lv
      .map((t, i) => t.filter(([j]) => allowed(j)).map(([j, a]): Term => (i === critLevel && scale?.has(j) ? [j, a * scale.get(j)!] : [j, a])))
      .filter((t) => t.length);
    const r = solveLexicographic(lp, objs);
    iterations += r.iterations;
    if (r.status !== "optimal") return null;
    // Sans manque de plus que le minimum (une recette écartée ne doit pas créer de manque).
    if (hasImports && b.objectives.imports.reduce((s, [j, a]) => s + a * r.x[j]!, 0) > importsFloor + 1e-6 * Math.max(1, importsFloor)) return null;
    return r.x;
  };

  // 4. Le simplexe minimise des machines fractionnaires : il peut éparpiller la production sur
  //    beaucoup de recettes à 0,01 machine, chacune comptant pour une machine entière une fois
  //    arrondie. Pour les critères qui se comptent en machines entières (machines, prix,
  //    pollution), on compare plusieurs solutions sur le total arrondi : la solution exacte, des
  //    variantes élaguées (sans les recettes à moins d'une machine) et le choix de l'heuristique.
  // Machines entières : une installation composée s'arrondit pièce par pièce.
  const rounded = (p: (typeof model.recipes)[number], x: number, value: (q: { cost: number | null; pollution: number | null; area: number | null }) => number) =>
    p.parts ? p.parts.reduce((s, q) => s + (q.perFarm ? q.count : Math.ceil((p.eff.recipe.wholeUnits ? Math.ceil(x - 1e-9) : x) * q.count - 1e-9)) * value(q), 0) : Math.ceil(x - 1e-9) * value(p);
  const real = (x: number[]): [number, number] => {
    let v = 0;
    let used = 0;
    const ceil = (t: number) => Math.ceil(t - 1e-9);
    model.recipes.forEach((p, j) => {
      if (x[j]! <= 1e-9) return;
      used++;
      if (req.criterion === "cost") v += rounded(p, x[j]!, (q) => q.cost ?? 0);
      else if (req.criterion === "pollution") v += p.parts ? rounded(p, x[j]!, (q) => q.pollution ?? 0) : ceil(x[j]!) * (p.pollution ?? 0);
      else if (req.criterion === "area") v += rounded(p, x[j]!, (q) => q.area ?? 0);
      else if (req.criterion === "machines" || req.criterion === "steps") v += rounded(p, x[j]!, () => 1);
      else v += b.objectives[req.criterion].reduce((s, [k, a]) => (k === j ? s + a * x[j]! : s), 0);
    });
    b.depots.forEach((d, k) => {
      const t = x[d.col]!;
      if (t <= 1e-9) return;
      if (req.criterion === "cost") v += ceil(t) * (model.depots[k]!.cost ?? 0);
      else if (req.criterion === "machines") v += ceil(t);
    });
    return [v, used];
  };
  // Plans essayés, par ensemble de recettes utilisées (critère « place » : plans de rechange).
  const wantAlt = req.criterion === "area" && !req.keepRecipes && req.roundingSearch !== false;
  const pool = new Map<string, { x: number[]; v: number }>();
  const supportOf = (v: number[]) => model.recipes.map((_, j) => (v[j]! > 1e-9 ? "1" : "0")).join("");
  const better = (a: number[], c: number[]) => {
    const [va, ua] = real(a);
    if (wantAlt) {
      const k = supportOf(a);
      if (!pool.has(k) || pool.get(k)!.v > va) pool.set(k, { x: a, v: va });
    }
    const [vc, uc] = real(c);
    return va < vc - 1e-9 * Math.max(1, Math.abs(vc)) || (Math.abs(va - vc) <= 1e-9 * Math.max(1, Math.abs(vc)) && ua < uc);
  };
  // Un essai n'est gardé que s'il tient toutes les contraintes : un dépôt de très grande capacité peut, par arrondi
  // numérique, sortir à 0 alors que le plan vend (il compterait alors 0 machine).
  const holds = (v: number[]) =>
    full.rows.every((r) => {
      const sum = r.terms.reduce((t, [j, a]) => t + a * v[j]!, 0);
      const tol = 1e-6 * Math.max(1, Math.abs(r.rhs), ...r.terms.map(([j, a]) => Math.abs(a * v[j]!)));
      return r.op === ">=" ? sum >= r.rhs - tol : r.op === "<=" ? sum <= r.rhs + tol : Math.abs(sum - r.rhs) <= tol;
    });
  let x = solveOn(() => true);
  if (!x) return fail();
  if (!req.fractional && (req.criterion === "machines" || req.criterion === "cost" || req.criterion === "pollution" || req.criterion === "area")) {
    // Élagage : écarter les recettes à moins d'une machine (toutes, la moitié, puis une), en partant de `start`.
    const prune = (start: number[], allow: (j: number) => boolean): number[] => {
      const banned = new Set<number>();
      let best = start;
      let cur = start;
      for (let round = 0; round < 8; round++) {
        const small = model.recipes.map((_, j) => j).filter((j) => cur[j]! > 1e-9 && cur[j]! < 1 - 1e-9).sort((p, q) => cur[p]! - cur[q]!);
        if (!small.length) break;
        let next: number[] | null = null;
        for (const tryBan of [small, small.slice(0, Math.ceil(small.length / 2)), small.slice(0, 1)]) {
          next = solveOn((j) => j >= nR || (allow(j) && !banned.has(j) && !tryBan.includes(j)));
          if (next) {
            for (const j of tryBan) banned.add(j);
            break;
          }
        }
        if (!next) break;
        cur = next;
        if (better(cur, best)) best = cur;
      }
      return best;
    };
    x = prune(x, () => true);
    if (req.preferred?.size) {
      const v1 = solveOn((j) => j >= nR || req.preferred!.has(model.recipes[j]!.id));
      if (v1 && better(v1, x)) x = v1;
    }
    // 5. Une machine peut sembler rentable en fractionnaire et traîner une petite chaîne qui, arrondie, coûte plus
    //    qu'elle ne fait gagner (ex. Mineshaft Drill : têtes de forage, acide, un second puits pour 0,07 machine ;
    //    retour d'un joueur, 2026-12-11). L'élagage ne retire que des recettes à moins d'une machine : on essaie
    //    aussi le plan sans chacune des machines qui perdent le plus à l'arrondi, et on garde le meilleur total entier.
    const value = (q: { cost: number | null; pollution: number | null; area: number | null }) =>
      req.criterion === "cost" ? (q.cost ?? 0) : req.criterion === "pollution" ? (q.pollution ?? 0) : req.criterion === "area" ? (q.area ?? 0) : 1;
    //    Même chose recette par recette : un second puits à une autre profondeur pour quelques centièmes de machine.
    const waste = new Map<string, number>();
    const wasteOf = new Map<number, number>();
    model.recipes.forEach((p, j) => {
      const t = x![j]!;
      if (t <= 1e-9) return;
      const exact = p.parts ? p.parts.reduce((s, q) => s + (q.perFarm ? q.count : t * q.count) * value(q), 0) : t * value(p);
      const m = p.eff.recipe.machine;
      const w = rounded(p, t, value) - exact;
      waste.set(m, (waste.get(m) ?? 0) + w);
      wasteOf.set(j, w);
    });
    const top = <K,>(m: Map<K, number>, cmp: (a: K, b: K) => number) => [...m].filter(([, w]) => w > 1e-6).sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).slice(0, 4).map(([k]) => k);
    const tries: ((j: number) => boolean)[] = [
      ...top(waste, (a, b) => a.localeCompare(b)).map((m) => (j: number) => model.recipes[j]!.eff.recipe.machine !== m),
      ...top(wasteOf, (a, b) => a - b).map((r) => (j: number) => j !== r),
    ];
    // Recettes du modèle qui produisent chaque objet (étape 6).
    const producersOf = new Map<string, number[]>();
    model.recipes.forEach((p, j) => {
      for (const [k, v] of Object.entries(p.perMin)) if (v > 0) producersOf.set(k, [...(producersOf.get(k) ?? []), j]);
    });
    // Réglage unique : chaque réglage d'une machine du plan, seul (ex. tous les puits à la même profondeur).
    for (const group of req.variants ?? []) {
      const ids = new Set(group);
      if (!model.recipes.some((p, j) => ids.has(p.id) && x![j]! > 1e-9)) continue;
      for (const id of group) if (model.recipes.some((p) => p.id === id)) tries.push((j) => !ids.has(model.recipes[j]!.id) || model.recipes[j]!.id === id);
    }
    for (const allow of req.keepRecipes ? [] : tries) {
      const c = solveOn((j) => j >= nR || allow(j));
      if (!c) continue;
      const pc = prune(c, allow);
      if (holds(pc) && better(pc, x)) x = pc;
    }
    // 6. Coût réel de l'arrondi dans le simplexe lui-même : chaque recette utilisée voit son coefficient multiplié par
    //    (total une fois arrondie) ÷ (total fractionnaire), et l'on recommence jusqu'à ce que les recettes utilisées ne
    //    changent plus. Une étape à 0,01 machine compte alors pour une machine entière : une voie faite de petites étapes
    //    perd sa fausse avance (Coal 352/s : électrolyse au lieu de Table Salt + Sulfuric Acid, retour du 2026-12-13).
    //    Les recettes non utilisées gardent le dernier multiplicateur connu.
    if (!req.keepRecipes && req.roundingSearch !== false && critLevel >= 0) {
      const scaleOf = (v: number[], scale: Map<number, number>) =>
        model.recipes.forEach((p, j) => {
          const t = v[j]!;
          if (t <= 1e-9) return;
          const exact = p.parts ? p.parts.reduce((s, q) => s + (q.perFarm ? q.count : t * q.count) * value(q), 0) : t * value(p);
          if (exact > 1e-12) scale.set(j, Math.max(1, rounded(p, t, value) / exact));
        });
      /** Rondes de mise à l'échelle sur les recettes permises ; garde le meilleur total entier dans `x`. */
      const scaled = (allow: (j: number) => boolean, start: Map<number, number>, from: number[], rounds = 6, near = Infinity) => {
        const scale = new Map(start);
        let cur = from;
        const seen = new Set<string>();
        for (let round = 0; round < rounds; round++) {
          scaleOf(cur, scale);
          const c = solveOn((j) => j >= nR || allow(j), scale);
          if (!c) break;
          const support = model.recipes.map((_, j) => (c[j]! > 1e-9 ? "1" : "0")).join("");
          if (seen.has(support)) break;
          seen.add(support);
          const inSupport = (j: number) => c[j]! > 1e-9;
          if (holds(c) && better(c, x!)) x = c;
          // L'élagage refait jusqu'à une vingtaine de simplexes : dans la recherche de proche en proche, seulement près du but.
          if (real(c)[0] <= real(x!)[0] * near || near === Infinity) {
            const pc = prune(c, (j) => inSupport(j) && allow(j));
            if (holds(pc) && better(pc, x!)) x = pc;
          }
          cur = c;
        }
        return scale;
      };
      const base = scaled(() => true, new Map(), x!);
      // Puis sans les recettes utilisées dont les fournisseurs perdent le plus à l'arrondi (une recette remplaçable par
      // une autre, au moins une sortie en commun), coûts réels compris : sans Table Salt + Sulfuric Acid, le simplexe
      // non corrigé partait vers le pétrole et la liquéfaction du charbon (9 218 cases). Les quatre premières seulement :
      // chaque essai refait plusieurs simplexes, et la recherche (objectif RP) résout des dizaines de plans.
      const best = x!;
      const lossOf = (v: number[], j: number) => {
        const p = model.recipes[j]!;
        const t = v[j]!;
        const exact = p.parts ? p.parts.reduce((s, q) => s + (q.perFarm ? q.count : t * q.count) * value(q), 0) : t * value(p);
        return rounded(p, t, value) - exact;
      };
      const upstream = new Map<number, number>();
      model.recipes.forEach((p, j) => {
        if (best[j]! <= 1e-9) return;
        if (!Object.entries(p.perMin).some(([k, v]) => v > 0 && (producersOf.get(k) ?? []).some((o) => o !== j))) return;
        let loss = 0;
        for (const [k, v] of Object.entries(p.perMin)) if (v < 0) for (const i of producersOf.get(k) ?? []) if (i !== j && best[i]! > 1e-9) loss += lossOf(best, i);
        if (loss > 1e-6) upstream.set(j, loss);
      });
      for (const j of top(upstream, (a, b) => a - b)) scaled((k) => k !== j, base, best);
      // Et sans une machine entière (toutes ses recettes) : Gasoline sans Mineshaft Drill, place d'abord, tombait plus
      // bas que le plan qui en avait le droit (40 774 contre 40 856 cases).
      const byMachine = new Map<string, number>();
      model.recipes.forEach((p, j) => {
        if (best[j]! <= 1e-9) return;
        const m = p.eff.recipe.machine;
        const other = Object.entries(p.perMin).some(([k, v]) => v > 0 && (producersOf.get(k) ?? []).some((o) => model.recipes[o]!.eff.recipe.machine !== m));
        if (other) byMachine.set(m, (byMachine.get(m) ?? 0) + lossOf(best, j) + (upstream.get(j) ?? 0));
      });
      // Repart d'un simplexe neuf sans la machine, comme si elle n'existait pas.
      for (const m of top(byMachine, (a, b) => a.localeCompare(b)).slice(0, 2)) {
        const allow = (k: number) => model.recipes[k]!.eff.recipe.machine !== m;
        const start = solveOn((k) => k >= nR || allow(k));
        if (!start) continue;
        const ps = prune(start, allow);
        if (holds(ps) && better(ps, x!)) x = ps;
        scaled(allow, new Map(), ps);
      }
      // 7. Recherche de proche en proche : chaque recette du plan à son tour est écartée, ou l'une de ses rivales imposée
      //    pour le même objet, et l'on repart du nouveau plan dès qu'un essai fait mieux. Les étapes 5 et 6 n'essaient
      //    que les quatre pires pertes, une fois (Coal 176/s : électrolyse ratée, 4 424 cases au lieu de 4 220 ;
      //    retour du 2026-12-16). Le nombre d'essais est borné : ce calcul se refait à chaque réglage.
      //    Les réglages d'une même machine (profondeurs du Mineshaft Drill) sont déjà essayés à l'étape 5.
      const settings = new Set((req.variants ?? []).flat());
      let left = req.localSearch === false ? 0 : LOCAL_TRIES;
      const done = new Set<string>();
      for (let moved = true; moved && left > 0; ) {
        moved = false;
        const cur = x!;
        const scale = new Map<number, number>();
        scaleOf(cur, scale);
        const used = model.recipes.map((_, j) => j).filter((j) => cur[j]! > 1e-9);
        // Plan sans cette machine : les étapes 5 et 6 l'ont déjà écartée, les essais n'y reviennent pas.
        const noSettings = !used.some((j) => settings.has(model.recipes[j]!.id));
        const consumed = new Set(used.flatMap((j) => Object.entries(model.recipes[j]!.perMin).flatMap(([k, v]) => (v < 0 ? [k] : []))));
        for (const k of req.demand.keys()) consumed.add(k);
        const moves: { key: string; loss: number; allow: (j: number) => boolean }[] = [];
        for (const j of used) {
          const loss = lossOf(cur, j);
          for (const [k, v] of Object.entries(model.recipes[j]!.perMin)) {
            if (!(v > 0) || !consumed.has(k)) continue;
            const rivals = (producersOf.get(k) ?? []).filter((o) => o !== j);
            if (!rivals.length) continue;
            moves.push({ key: `-${j}`, loss: loss + 1e9, allow: (q) => q !== j });
            for (const o of rivals) if (cur[o]! <= 1e-9 && !settings.has(model.recipes[o]!.id)) moves.push({ key: `${k}=${o}`, loss, allow: (q) => q === o || !(model.recipes[q]!.perMin[k]! > 0) });
          }
        }
        moves.sort((a, b) => b.loss - a.loss || a.key.localeCompare(b.key));
        for (const m of moves) {
          const id = `${supportOf(cur)}|${m.key}`;
          if (done.has(id)) continue;
          done.add(id);
          if (left-- <= 0) break;
          const before: number[] | null = x;
          scaled((j) => m.allow(j) && !(noSettings && settings.has(model.recipes[j]!.id)), scale, cur, LOCAL_ROUNDS, LOCAL_NEAR);
          if (x !== before) {
            moved = true;
            break;
          }
        }
      }
    }
  }
  const sol = x; // jamais null : x n'est remplacé que par un essai réussi
  if (!sol) return fail();
  const keep = (v: number) => v > 1e-9;
  const machines = new Map<string, number>();
  model.recipes.forEach((p, j) => {
    if (keep(sol[j]!)) machines.set(p.id, sol[j]!);
  });
  const imports = new Map<string, number>();
  for (const im of b.imports) if (keep(sol[im.col]!)) imports.set(im.item, sol[im.col]!);
  const sells = new Map<string, number>();
  for (const s of b.sells) if (keep(sol[s.col]!)) sells.set(s.item, sol[s.col]!);
  const depots = new Map<string, number>();
  for (const d of b.depots) if (keep(sol[d.col]!)) depots.set(d.id, sol[d.col]!);
  const supplies = new Map<string, number>();
  for (const s of b.supplies) if (keep(sol[s.col]!)) supplies.set(s.item, sol[s.col]!);
  let alternatives: OptimizeResult["alternatives"];
  if (wantAlt) {
    const mine = supportOf(sol);
    const v0 = real(sol)[0];
    alternatives = [...pool]
      .filter(([k, c]) => k !== mine && c.v <= v0 * 1.2 + 1e-9 && holds(c.x))
      .sort((a, b) => a[1].v - b[1].v)
      .slice(0, 2)
      .map(([, c]) => ({ recipes: model.recipes.filter((_, j) => c.x[j]! > 1e-9).map((p) => p.id), value: c.v }));
  }
  return { status: "ok", machines, imports, energyImport: b.energyCol >= 0 && keep(sol[b.energyCol]!) ? sol[b.energyCol]! : 0, sells, supplies, depots, impossible, iterations, ...(alternatives?.length ? { alternatives } : {}) };
}
