// Toute l'usine : les modules de chaque étape du plan placés sur une même grille, reliés par des tuyaux
// et alimentés par un réseau électrique. Algorithme de la maquette v8 (maquette/usine.gen.test.ts, qui
// l'appelle) : plusieurs essais de placement serré, puis, en mode « recalculé pour l'usine entière »,
// collecteurs sans bout imposé, dispositions internes et rotations choisies vers les voisins, recuit,
// passages du collecteur central d'une double rangée, et une seule prise par collecteur. Pur, sans DOM :
// tourne aussi dans un Web Worker (entrée et résultat se copient tels quels).

import { isVoided, voidedOutputs } from "../voids.ts";
import type { PortsEntry } from "../extension-types.ts";
import { needsHV, type Catalog } from "./catalog.ts";
import { OPPOSITE, place as placeBlock, STEP, type Dir, type Rot } from "./geometry.ts";
import type { SbCatalog } from "../sandbox/catalog.ts";
import { layoutFromModules, touchRoute } from "../schematic/convert.ts";
import { asUnits, type Composite } from "./composite.ts";
import { allKnown, checkCatalog, checkLayout, feedsOf, runFor } from "./verify.ts";
import { alternatives, designModule, passageOptions, passageText, redesign, requestFromStep, withoutNet, withPieces, type ModulePlan, type ModuleRequest, type Namer, type Passage, type PoseCriterion } from "./module.ts";
import { planLines, type Chain } from "./lines.ts";
import { Grid, route, type Occupant } from "./route.ts";
import { placeRusty, type RustyCrossing } from "./rusty.ts";
import { placeValves, type ValveBypass } from "./valves.ts";
import { msg, type Message } from "../message.ts";

// Sens en nombres pour le chercheur des liaisons (S27 bis) : 0 nord, 1 est, 2 sud, 3 ouest (pair : vertical).
const DIRS: Dir[] = ["N", "E", "S", "W"];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
/** Sens suivants d'un tuyau arrivé en allant vers d : tout droit ou en tournant, jamais en arrière (ordre N, E, S, O). */
const FORWARD = [
  [0, 1, 3],
  [0, 1, 2],
  [1, 2, 3],
  [0, 2, 3],
];
/** Dans un croisement : tout droit seulement. */
const AHEAD = [[0], [1], [2], [3]];

/** Une étape du plan, prête à devenir un module de l'usine. */
export type FactoryStep = {
  key: string;
  /** Machine de l'étape (id). */
  machine: string;
  /** « 3 × Blast Furnace » ; « ≈ » devant pour des arbres. */
  label: string;
  /** Ce que l'étape produit. */
  sub: string;
  /** Profondeur depuis l'objectif (0 = produit final). */
  depth: number;
  /** Consommation électrique moyenne du module (MF/s). */
  power: number;
  /** Demande de module (null : pas encore dessiné, comme les arbres). */
  req: ModuleRequest | null;
  entry: PortsEntry | null;
  size: { w: number; l: number } | null;
  /** Place réservée d'une étape sans module : taille de son plan de pose (ferme, moteurs, S14) ; sinon 12 × 12. */
  reserve?: Reserve | null;
};
export type FactoryEdge = { from: string; to: string; item: string; perMin: number; loop?: boolean };
/** Bord de l'usine où sort un produit à évacuer (S27). */
export type EvacSide = "haut" | "bas" | "gauche" | "droite";
/** Un sous-produit que rien n'utilise dans le plan : il part par un tuyau jusqu'au bord de l'usine (S27). */
export type FactoryEvacReq = { from: string; item: string; perMin: number; side?: EvacSide };
/** Son tuyau : le bord atteint, la case au bord, les cases posées (`ok` : faux s'il n'a pas pu être tracé). */
export type FactoryEvac = FactoryEvacReq & { id: string; side: EvacSide; at: { x: number; y: number }; cells: string[]; ok: boolean };
export type FactoryOptions = {
  /** Coller deux modules (sortie contre entrée) quand c'est possible, sans tuyau. */
  glue?: boolean;
  /** Poteaux recalculés pour toute l'usine, au lieu de garder ceux des modules. */
  globalPoles?: boolean;
  /** Recalculé pour l'usine entière : une seule prise par collecteur, modules réorganisés vers leurs voisins. */
  full?: boolean;
  /** Cases de plus permises dans chaque sens pendant le recuit. */
  room?: number;
  /** Un passage du collecteur central qui élargit son module est permis. */
  widen?: boolean;
  /** Bord choisi pour chaque produit à évacuer (objet → bord) ; sinon le bord le plus proche. */
  evacSides?: Record<string, EvacSide>;
  /** Croisements entre modules en Rusty Pipe Intersection là où le débit et la place le permettent (`placeRusty`). */
  rusty?: boolean;
  /** Entrées servies par une Item Valve Control par machine au lieu d'un té (têtes de forage, `placeValves`). */
  valves?: string[];
  /** S42 : temps de calcul visé (ms). Passé ce temps, les essais facultatifs s'arrêtent et le meilleur plan trouvé est rendu (`cut`). */
  budgetMs?: number;
};
export type FactoryInput = {
  steps: FactoryStep[];
  edges: FactoryEdge[];
  /** Ce qu'il faut évacuer (S27) : sous-produits qu'aucune étape n'utilise. */
  evac?: FactoryEvacReq[];
  /** Noms des objets et des machines (id → nom). */
  names: Record<string, string>;
  cat: Catalog;
  /** Parcelle du joueur, en cases (sert au placement : on évite d'en sortir). */
  plot: { w: number; h: number };
  options?: FactoryOptions;
  /** Ressources à plusieurs lignes, et l'Overflow Gate (ports relevés). */
  lines?: ItemLines[];
  gates?: GateSet;
  /** Item Valve Control (ports relevés), si l'option `valves` est demandée. */
  valve?: { id: string; price: number | null; entry: PortsEntry };
  /** Machines ajoutées au plan pour partager un débit (déjà dans les étapes). */
  extras?: { key: string; n: number; item: string }[];
  /** S56 : catalogue du bac à sable, pour vérifier chaque module et chaque étape collée (sans lui, rien n'est vérifié). */
  sb?: SbCatalog | null;
};
/** Avancement : part faite (0 à 1) et étape en cours, en mots de joueur. */
export type FactoryProgress = (done: number, label: Message) => void;

/** Bout d'un ensemble modulaire (départ ou arrivée d'une ressource) : la case du bord et le sens vers l'extérieur. */
export type AsmEnd = { item: string; role: "entrée" | "sortie"; x: number; y: number; dir: Dir };
/** Place d'un ensemble modulaire : sa taille, ses bouts, et les tuyaux de son plan de pose (nombre, prix). */
export type Reserve = { w: number; h: number; label: string; ends?: AsmEnd[]; pipes?: number; pipesCost?: number };

type Pole = Catalog["poles"][number];
type Pt = { x: number; y: number };
export type FactoryBox = { key: string; machine: string; label: string; sub: string; x: number; y: number; w: number; h: number; rot: number; col: number; mod: ModulePlan | null; power: number; /** Place d'un ensemble modulaire, à la taille de son plan de pose (S14). */ assembly?: boolean };
export type FactoryPlug = Pt & { key: string; load: number; /** Prise d'une machine HV (Air Separation Unit) : seul un HV Pole la sert. */ hv?: boolean };
export type FactoryPole = Pt & { id: string; type: Pole; plugs: FactoryPlug[]; load: number; module?: string };
export type FactoryCable = { from: Pt & { id: string }; to: FactoryPole; d: number; relays: number; relayType: Pole; load: number; lines: number; internal: boolean; /** Branche HV partie de l'arrivée : un HV Transformer y passe du réseau normal au HV. */ transformer?: boolean };
export type FactoryNet = { id: string; item: string; perMin: number; from: string; to: string[]; /** Autres sources (fusion). */ more?: string[]; /** Débit du tuyau le plus rapide (par seconde), dépassé ou non. */ cap?: number; over?: boolean };
/** Overflow Gate posée sur un tuyau : sa place, sa rotation, la case d'entrée, celle de sortie et celle du surplus. */
export type FactoryGate = { id: string; net: string; x: number; y: number; w: number; h: number; rot: Rot; from: Pt; to: Pt; side: Pt; perSec: number };
/** Ressource dont le débit dépasse un tuyau : ses lignes, de la sortie de chaque groupe de machines aux clients. */
/** Overflow Gate de chaque type (ports relevés). */
export type GateSet = Partial<Record<"objet" | "fluide", { id: string; price: number | null; entry: PortsEntry }>>;
export type ItemLines = { item: string; from: string; kind: "objet" | "fluide"; cap: number; perSource: number; /** Débit de chaque sortie, dans l'ordre (Overflow Gate) ; sinon `perSource`. */ flows?: number[]; gate: boolean; chains: Chain[]; /** Machines ajoutées au module producteur. */ extra: number };
/**
 * Passage du collecteur central gardé pour un module : le texte, les choix (ressource, rangée, machine) et si
 * le module en devient plus grand qu'avant (seulement avec l'option `widen`).
 */
export type FactoryPassage = { text: Message; choices: { item: string; passage: Passage }[]; wider: boolean };

export type FactoryPlan = {
  /** S42 : calcul abrégé par `budgetMs` ; un calcul complet peut donner un meilleur plan. */
  cut?: true;
  W: number;
  H: number;
  boxes: FactoryBox[];
  /** Cases de la grille de l'usine : tuyaux entre modules (et collecteurs des modules en mode complet). */
  cells: Map<string, Occupant>;
  nets: FactoryNet[];
  /** Cases de tuyau de chaque liaison (collecteurs compris en mode complet). */
  netCells: Record<string, number>;
  /** Liaisons collées (« fournisseur>client »), sans tuyau. */
  glued: string[];
  /** S56 : liaisons collées machine contre machine (le port de sortie du fournisseur touche le client) : la case de contact. */
  touches: { from: string; to: string; item: string; x: number; y: number; dir: Dir }[];
  /** Overflow Gates posées, et machines ajoutées faute de répartition possible (étape, nombre, ressource). */
  gates: FactoryGate[];
  extras: { key: string; n: number; item: string }[];
  /** Liaisons non tracées (« objet : fournisseur → client »). */
  problems: Message[];
  /** Tuyaux des produits à évacuer, jusqu'au bord de l'usine (S27). */
  evacs: FactoryEvac[];
  poleNodes: FactoryPole[];
  links: FactoryCable[];
  feed: Pt;
  passagesKept: Map<string, FactoryPassage>;
  full: boolean;
  /** Écart gardé entre deux modules. */
  CLRused: number;
  stats: {
    /** Cases de tuyau entre modules. */
    pipeCells: number;
    /** Cases de tuyau en tout (collecteurs des modules compris). */
    allPipeCells: number;
    /** Croisements des tuyaux entre modules. */
    crossings: number;
    allCrossings: number;
    /** Dont croisements en Rusty (option `rusty`). */
    rusty?: number;
    /** Item Valve Control posées (option `valves`), leur prix, et les tés de ces collecteurs restés des tés. */
    valves?: { n: number; cost: number | null; skipped: number };
    /** Électricité consommée par toute l'usine (MF/s). */
    total: number;
    relays: number;
    upgraded: number;
    overloaded: number;
    polesCost: number;
    modulesCost: number;
    keptPoles: number;
    newPoles: number;
    /** Cases de tuyau retirées à la fin (appendices qui ne menaient nulle part), en mode recalculé. */
    pruned: number;
    /** HV Transformers à l'arrivée (un par branche HV), comptés dans `polesCost`. */
    transformers: number;
  };
  /** Croisements posés en Rusty (option `rusty`) : ils remplacent le croisement d'une case et les bouts de tuyau droits de leur socle. */
  rusty?: RustyCrossing[];
  /** Item Valve Control (option `valves`) : chacune remplace un té du collecteur et les deux bouts de tuyau droits voisins. */
  valves?: ValveBypass[];
  /** Traces de calcul (essais, passages, prises), pour la mise au point. */
  debug: { tries: string[]; passages: string[]; taps: string[] };
};

/** Le module tourné d'un quart de tour (sens horaire) : tous les bâtiments ont 4 rotations en jeu. */
const TURN: Record<Dir, Dir> = { N: "E", E: "S", S: "W", W: "N" };
export function turnModule(m: ModulePlan): ModulePlan {
  const H = m.height;
  const cell = <T extends { x: number; y: number }>(o: T): T => ({ ...o, x: H - 1 - o.y, y: o.x });
  const point = <T extends { x: number; y: number }>(o: T): T => ({ ...o, x: H - o.y, y: o.x });
  const rect = <T extends { x: number; y: number; w: number; h: number }>(o: T): T => ({ ...o, x: H - o.y - o.h, y: o.x, w: o.h, h: o.w });
  return {
    ...m,
    width: m.height,
    height: m.width,
    machines: m.machines.map((q) => ({ ...rect(q), rot: ((q.rot + 1) % 4) as typeof q.rot, cells: q.cells.map(cell), power: q.power.map(point), ports: q.ports.map((pt) => ({ ...pt, cell: cell(pt.cell), facing: TURN[pt.facing] })) })),
    pieces: m.pieces.map((pc) => ({ ...cell(pc), links: pc.links.map((d) => TURN[d]), ...(pc.crossLinks ? { crossLinks: pc.crossLinks.map((d) => TURN[d]) } : {}) })),
    nets: m.nets.map((n) => ({ ...n, end: n.end ? { ...cell(n.end), dir: TURN[n.end.dir] } : null })),
    poles: m.poles.map(rect),
  };
}
const fourTurns = (m: ModulePlan) => [m, turnModule(m), turnModule(turnModule(m)), turnModule(turnModule(turnModule(m)))];

/** Case `p` d'un module de `w` × `h` cases, tourné `r` fois d'un quart de tour. */
function turnCell(p: Pt, w: number, h: number, r: number): Pt {
  let q = p;
  let [ww, hh] = [w, h];
  for (let k = 0; k < r; k++) {
    q = { x: hh - 1 - q.y, y: q.x };
    [ww, hh] = [hh, ww];
  }
  return q;
}

/** Un ensemble modulaire dans ses 4 rotations. */
function asmTurns(w: number, h: number, ends: AsmEnd[]): { w: number; h: number; ends: AsmEnd[] }[] {
  const out = [{ w, h, ends }];
  for (let r = 1; r < 4; r++) {
    const p = out[r - 1]!;
    out.push({ w: p.h, h: p.w, ends: p.ends.map((e) => ({ ...e, x: p.h - 1 - e.y, y: e.x, dir: TURN[e.dir] })) });
  }
  return out;
}

/** Overflow Gates permises : toutes, aucune, ou par type. */
export type GateAllowed = boolean | { objet: boolean; fluide: boolean };
function gateSet(ok: GateAllowed | undefined, ports: Record<string, PortsEntry>, cat: Catalog): GateSet {
  const out: GateSet = {};
  for (const kind of ["objet", "fluide"] as const) {
    const piece = cat.gates[kind];
    const entry = piece && ports[piece.id];
    if ((ok === true || (ok && ok[kind])) && piece && entry?.footprint) out[kind] = { id: piece.id, price: piece.price, entry };
  }
  return out;
}

/** Ce qu'il faut savoir d'une étape du plan (champs de `Step`). */
type PlanStep = Parameters<typeof requestFromStep>[0] & { key: string; depth: number; recipeId?: string; machinesExact?: number };

/**
 * Entrée de `designFactory` pour un plan : une étape par module (demande, relevé des ports, taille du wiki),
 * les liaisons et les noms. Les étapes sans module (arbres, centrales composées) gardent une place réservée.
 */
export function factoryInput(
  plan0: { steps: PlanStep[]; edges: FactoryEdge[]; fixed?: { steps: { key: string }[] }; lineExtras?: { key: string; n: number; item: string }[] },
  look0: {
    name: Namer;
    isFluid: (item: string) => boolean;
    machine: (id: string) => { cost: number | null; size: { w: number; l: number } | null } | null;
    ports: Record<string, PortsEntry>;
    /** Taille réelle d'une étape sans module (ensemble modulaire posé, S14). */
    reserve?: (key: string) => Reserve | null;
    /** Étape faite d'une machine composée (moteur diesel modulaire) : posée et câblée comme une machine ordinaire. */
    unit?: (key: string) => Composite | null;
    /** S56 : catalogue du bac à sable, pour vérifier les plans de pose. */
    sb?: SbCatalog | null;
    /** Produits d'une recette dans l'ordre (ports de sortie, comme le bac à sable). */
    outOrder?: (recipe: string) => string[] | undefined;
    /** Overflow Gates permises (débloquées, pas d'option contraire). */
    gate?: GateAllowed;
  },
  cat: Catalog,
  plot: { w: number; h: number },
  pose: { priority: PoseCriterion[]; tier3Only?: boolean },
  options: FactoryOptions = {},
): FactoryInput {
  const { plan, units } = asUnits(plan0, look0.unit);
  const look = units.size ? withUnits(look0, units) : look0;
  const names: Record<string, string> = {};
  const nm = (id: string) => (names[id] ??= look.name(id));
  const gates = gateSet(look.gate, look.ports, cat);
  const lines = itemLines(plan, look, cat, gates);
  const valveEntry = options.valves?.length && cat.valve ? look.ports[cat.valve.id] : undefined;
  const valve = valveEntry?.footprint && cat.valve ? { id: cat.valve.id, price: cat.valve.price, entry: valveEntry } : null;
  const steps = plan.steps.map((s0): FactoryStep => {
    const extra = lines.filter((l) => l.from === s0.key).reduce((t, l) => t + l.extra, 0);
    // Ce que la machine détruit seule ne demande ni collecteur ni tuyau.
    const s = { ...s0, machines: s0.machines + extra, voided: voidedOutputs(plan, s0) };
    const parts = partsOf(s0.key, s.machines, lines);
    const m = look.machine(s.machine);
    const unit = units.get(s.machine);
    const base = m ? requestFromStep(s, look.isFluid, m.cost, s.recipeId ? look.outOrder?.(s.recipeId) : undefined, unit) : null;
    const valves = valve && base?.inputs.some((f) => options.valves!.includes(f.item)) ? { valves: { id: valve.id, entry: valve.entry, items: new Set(options.valves) } } : {};
    const req = base ? { ...base, priority: pose.priority, ...(pose.tier3Only ? { tier3Only: true } : {}), ...(parts ? { parts } : {}), ...valves } : null;
    for (const f of [...s.inputs, ...s.byproducts]) nm(f.item);
    const reserve = req ? null : (look.reserve?.(s.key) ?? null);
    return { key: s.key, machine: s.machine, label: reserve?.label ?? `${s.machineKind === "farm" ? "≈ " : ""}${s.machines} × ${nm(s.machine)}`, sub: nm(s.item), depth: s.depth, power: Math.max(0, s.energyAvg ?? 0), req, entry: look.ports[s.machine] ?? null, size: m?.size ?? null, ...(reserve ? { reserve } : {}) };
  });
  const keys = new Set(steps.map((s) => s.key));
  const edges = plan.edges.filter((e) => keys.has(e.from) && keys.has(e.to));
  for (const e of edges) nm(e.item);
  // S27 : ce qu'aucune étape n'utilise d'un sous-produit (tout, ou le surplus) sort par un tuyau jusqu'au bord.
  const evac = plan.steps.flatMap((s) =>
    s.byproducts
      // Toutes les liaisons comptent, boucles comprises (un sous-produit qui remonte la chaîne est consommé).
      .map((b) => ({ b, left: b.perMin - plan.edges.filter((e) => e.from === s.key && e.item === b.item).reduce((t, e) => t + e.perMin, 0) }))
      .filter(({ b, left }) => left > 1e-6 && !isVoided(plan, s, b.item))
      .map(({ b, left }): FactoryEvacReq => ({ from: s.key, item: b.item, perMin: left, ...(options.evacSides?.[b.item] ? { side: options.evacSides[b.item] } : {}) })),
  );
  return { steps, edges, evac, names, cat, plot, options, ...(lines.length ? { lines } : {}), ...(Object.keys(gates).length ? { gates } : {}), ...(valve ? { valve } : {}), ...(plan.lineExtras?.length ? { extras: plan.lineExtras } : {}), ...(look.sb ? { sb: look.sb } : {}) };
}

/** Ressources dont le débit dépasse un tuyau, une seule étape les produisant : la répartition en lignes. */
function itemLines(plan: { steps: PlanStep[]; edges: FactoryEdge[]; fixed?: { steps: { key: string }[] } }, look: { isFluid: (item: string) => boolean; machine: (id: string) => unknown }, cat: Catalog, gates: GateSet): ItemLines[] {
  const out: ItemLines[] = [];
  for (const item of [...new Set(plan.edges.map((e) => e.item))]) {
    const es = plan.edges.filter((e) => e.item === item && e.from !== e.to);
    const from = es[0]?.from;
    const p = plan.steps.find((s) => s.key === from);
    if (!p || es.some((e) => e.from !== from || e.loop) || p.machineKind === "farm" || p.parts || p.machines < 1 || !look.machine(p.machine)) continue;
    const kind = look.isFluid(item) ? "fluide" : "objet";
    const cap = Math.max(0, ...cat.pipes.filter((q) => q.kind === kind).map((q) => q.flowPerSec));
    const total = (item === p.item ? p.demandPerMin : (p.byproducts.find((b) => b.item === item)?.perMin ?? 0)) / 60;
    if (total <= cap + 1e-6) continue;
    const clients = es.map((e) => {
      const c = plan.steps.find((s) => s.key === e.to);
      return c && c.machineKind !== "farm" && !c.parts && c.machines >= 1 ? { key: e.to, n: c.machines, p: e.perMin / 60 / c.machines } : null;
    });
    if (clients.some((c) => !c) || new Set(es.map((e) => e.to)).size !== es.length) continue;
    const list = clients as { key: string; n: number; p: number }[];
    const s = total / Math.max(1e-9, Math.min(p.machines, p.machinesExact ?? p.machines)); // une machine à fond
    if (s > cap + 1e-6) continue;
    const gate = !!gates[kind];
    // Le plus de machines par sortie d'abord (moins de tuyaux) ; sans machine de plus si possible.
    // Chaque groupe de producteurs donne son vrai débit (groupes inégaux, comme `partsOf`) : sans cela, tous comptaient
    // pour le plus petit, il « manquait » un peu de débit et le calcul finissait à un producteur par tuyau (retour du
    // 2026-12-11 : des dizaines de tuyaux tier I pour l'eau).
    let best: { r: NonNullable<ReturnType<typeof planLines>>; k: number; flows: number[] } | null = null;
    for (let k = Math.floor(cap / s + 1e-6); k >= 1; k--) {
      const G = Math.ceil(p.machines / k);
      const flows = shares(p.machines, G).map((n) => Math.min(cap, s * Math.max(1, n)));
      const r = planLines(list, G, Math.min(cap, s * Math.max(1, Math.floor(p.machines / G))), cap, gate, flows);
      if (!r) continue;
      if (!best || r.extra < best.r.extra) best = { r, k, flows };
      if (!r.extra) break;
    }
    // Nombre fixé par le joueur : on n'ajoute rien (le dépassement sera signalé).
    if (!best || (best.r.extra && (best.k > 1 || plan.fixed?.steps.some((q) => q.key === p.key)))) continue;
    const G = Math.ceil(p.machines / best.k);
    out.push({ item, from: from!, kind, cap, perSource: s * Math.max(1, Math.floor(p.machines / G)), ...(best.r.gate ? { flows: best.flows } : {}), gate: best.r.gate, chains: best.r.chains, extra: best.r.extra });
  }
  return out;
}

/** Les machines composées, connues comme les autres (prix, ports, nom). */
function withUnits<L extends { machine: (id: string) => { cost: number | null; size: { w: number; l: number } | null } | null; ports: Record<string, PortsEntry>; name?: Namer }>(look: L, units: Map<string, Composite>): L {
  return {
    ...look,
    machine: (id: string) => { const c = units.get(id); return c ? { cost: c.cost, size: null } : look.machine(id); },
    ports: { ...look.ports, ...Object.fromEntries([...units].map(([id, c]) => [id, c.entry])) },
    ...(look.name ? { name: (id: string) => units.get(id)?.name ?? look.name!(id) } : {}),
  };
}

/** Machines à ajouter au plan pour que chaque débit se partage entre les tuyaux (pas d'Overflow Gate possible). */
export function lineExtras(plan: Parameters<typeof itemLines>[0], look: { isFluid: (item: string) => boolean; machine: (id: string) => unknown; ports: Record<string, PortsEntry>; gate?: GateAllowed; unit?: (key: string) => Composite | null }, cat: Catalog): { key: string; n: number; item: string }[] {
  return itemLines(asUnits(plan, look.unit).plan, look, cat, gateSet(look.gate, look.ports, cat)).flatMap((l) => (l.extra ? [{ key: l.from, n: l.extra, item: l.item }] : []));
}

/** `machines` réparties en `n` parts aussi égales que possible (les plus petites d'abord). */
const shares = (machines: number, n: number): number[] => Array.from({ length: n }, (_, i) => Math.floor(((i + 1) * machines) / n) - Math.floor((i * machines) / n));

/** Machines de chaque ligne d'une étape, par ressource. */
function partsOf(key: string, machines: number, lines: ItemLines[]): Record<string, number[]> | null {
  const out: Record<string, number[]> = {};
  for (const l of lines) {
    const all = l.chains.flat();
    if (l.from === key) {
      const n = all.filter((q) => q.source >= 0).length;
      // Parts aussi égales que possible.
      out[l.item] = shares(machines, n);
    }
    const mine = all.filter((q) => q.client === key && q.machines);
    if (mine.length) out[l.item] = mine.map((q) => q.machines);
  }
  return Object.keys(out).length ? out : null;
}

type Box = FactoryBox & { /** Ensemble modulaire à bouts connus : sa taille et ses bouts, dans les 4 rotations. */ asm?: { w: number; h: number; ends: AsmEnd[] }[]; placed: boolean; variants: ModulePlan[]; req: ModuleRequest | null; entry: PortsEntry | null; size: { w: number; l: number } | null };
type Rect = { x0: number; y0: number; x1: number; y1: number };

/** Plan de toute l'usine. `progress` est appelé de temps en temps (pour une barre d'avancement). */
export function designFactory(input: FactoryInput, progress: FactoryProgress = () => {}): FactoryPlan {
  const { cat, plot: PLOT } = input;
  const { glue = false, globalPoles = false, full = false, room = 0, widen = false } = input.options ?? {};
  // S42 : limite de temps facultative ; sans elle, rien ne change.
  const deadline = input.options?.budgetMs ? performance.now() + input.options.budgetMs : Infinity;
  let cut = false;
  const late = () => performance.now() > deadline && (cut = true);
  const edgesAll = input.edges;
  const name: Namer = (id) => input.names[id] ?? id;
  const safe = <T>(f: () => T, fallback: T): T => {
    try {
      return f();
    } catch {
      return fallback;
    }
  };

  progress(0, msg("fac.step.plans"));
  const maxD = Math.max(0, ...input.steps.map((s) => s.depth));
  const boxes: Box[] = input.steps.map((s) => {
    const mod = s.req ? designModule(s.req, s.entry, s.size, cat, name, input.sb ?? null) : null;
    return { key: s.key, machine: s.machine, label: s.label, sub: s.sub, w: mod?.width ?? s.reserve?.w ?? 12, h: mod?.height ?? s.reserve?.h ?? 12, x: 0, y: 0, col: maxD - s.depth, mod, placed: false, power: s.power, variants: mod ? fourTurns(mod) : [], rot: 0, req: s.req, entry: s.entry, size: s.size, ...(!mod && s.reserve ? { assembly: true } : {}), ...(!mod && s.reserve?.ends?.length ? { asm: asmTurns(s.reserve.w, s.reserve.h, s.reserve.ends) } : {}) };
  });
  const byKey = new Map(boxes.map((b) => [b.key, b]));
  const endOf = (b: Box, item: string, role: "entrée" | "sortie") =>
    (b.asm ? b.asm[b.rot]!.ends.find((n) => n.role === role && name(n.item) === name(item)) : b.mod?.nets.find((n) => n.role === role && name(n.item) === name(item))?.end) ?? null;
  const anchorAbs = (b: Box, end: { x: number; y: number; dir: Dir }) => ({ x: b.x + end.x + STEP[end.dir].x, y: b.y + end.y + STEP[end.dir].y });
  const producers = (k: string) => edgesAll.filter((e) => e.to === k && !e.loop).map((e) => ({ e, p: byKey.get(e.from)! }));

  const empty = (): FactoryPlan => ({
    W: 0,
    H: 0,
    boxes: [],
    cells: new Map(),
    nets: [],
    evacs: [],
    netCells: {},
    glued: [],
    touches: [],
    gates: [],
    extras: [],
    problems: [],
    poleNodes: [],
    links: [],
    feed: { x: 1, y: 1 },
    passagesKept: new Map(),
    full,
    CLRused: 0,
    stats: { pipeCells: 0, allPipeCells: 0, crossings: 0, allCrossings: 0, total: 0, relays: 0, upgraded: 0, overloaded: 0, polesCost: 0, modulesCost: 0, keptPoles: 0, newPoles: 0, pruned: 0, transformers: 0 },
    debug: { tries: [], passages: [], taps: [] },
  });
  if (!boxes.length) return empty();

  // ------------------------------------------------------------ placement serré
  const setRot = (b: Box, r: number) => {
    if (b.asm) {
      b.rot = r;
      [b.w, b.h] = [b.asm[r]!.w, b.asm[r]!.h];
      return;
    }
    if (!b.variants.length) return;
    b.rot = r;
    b.mod = b.variants[r]!;
    b.w = b.mod.width;
    b.h = b.mod.height;
  };
  // Usine entière : la distance d'une liaison est celle qui sépare les deux collecteurs (segments), puisque le
  // tuyau peut s'y raccorder n'importe où (une seule prise par collecteur).
  let useCollectors = false;
  const rectGap = (a: Rect, b: Rect) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1) + Math.max(0, a.y0 - b.y1, b.y0 - a.y1);
  const collRect = (b: Box, item: string, role: "entrée" | "sortie"): Rect => {
    const end = b.asm ? endOf(b, item, role) : null;
    if (end) return { x0: b.x + end.x, y0: b.y + end.y, x1: b.x + end.x, y1: b.y + end.y };
    const base = b.variants[0];
    const n = base?.nets.find((x) => x.role === role && x.item === item);
    if (!base || !n) return { x0: b.x + b.w / 2, y0: b.y + b.h / 2, x1: b.x + b.w / 2, y1: b.y + b.h / 2 };
    let p1: Pt;
    let p2: Pt;
    if (n.via && n.end) {
      // Collecteur central sorti par un passage entre deux machines : la prise est au bout du passage.
      p1 = { x: n.end.x, y: n.end.y };
      p2 = p1;
    } else if (base.folds > 1 && n.end) {
      const ys = base.pieces.filter((pc) => pc.x === n.end!.x && (pc.net === n.id || pc.crossNet === n.id)).map((pc) => pc.y);
      p1 = { x: n.end.x, y: Math.min(...ys) };
      p2 = { x: n.end.x, y: Math.max(...ys) };
    } else if (n.lane) {
      p1 = { x: n.lane.x0, y: n.lane.y };
      p2 = { x: n.lane.x1, y: n.lane.y };
    } else return { x0: b.x + b.w / 2, y0: b.y + b.h / 2, x1: b.x + b.w / 2, y1: b.y + b.h / 2 };
    const q1 = turnCell(p1, base.width, base.height, b.rot);
    const q2 = turnCell(p2, base.width, base.height, b.rot);
    return { x0: b.x + Math.min(q1.x, q2.x), y0: b.y + Math.min(q1.y, q2.y), x1: b.x + Math.max(q1.x, q2.x), y1: b.y + Math.max(q1.y, q2.y) };
  };
  /**
   * Places libres pour `b` (dans sa rotation du moment) parmi les modules `obstacles`, écart `CLR` : une carte des
   * coins haut-gauche permis sur [0, X] × [0, Y], lue en O(1) (S27 bis : remplace une boucle sur tous les modules à
   * chaque position essayée ; même règle que `sep` : deux modules séparés d'au moins `CLR` cases sur un axe).
   */
  const freeMap = (b: Box, obstacles: Box[], CLR: number, X: number, Y: number): ((x: number, y: number) => boolean) => {
    const w = X + 2;
    const diff = new Int32Array((X + 2) * (Y + 2));
    for (const o of obstacles) {
      // Coins interdits : o.x - b.w - CLR < x < o.x + o.w + CLR, et de même en y.
      const xa = Math.max(0, o.x - b.w - CLR + 1);
      const xb = Math.min(X, o.x + o.w + CLR - 1);
      const ya = Math.max(0, o.y - b.h - CLR + 1);
      const yb = Math.min(Y, o.y + o.h + CLR - 1);
      if (xa > xb || ya > yb) continue;
      diff[ya * w + xa]! += 1;
      diff[ya * w + xb + 1]! -= 1;
      diff[(yb + 1) * w + xa]! -= 1;
      diff[(yb + 1) * w + xb + 1]! += 1;
    }
    for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++) diff[y * w + x]! += (x ? diff[y * w + x - 1]! : 0) + (y ? diff[(y - 1) * w + x]! : 0) - (x && y ? diff[(y - 1) * w + x - 1]! : 0);
    return (x, y) => x >= 0 && y >= 0 && x <= X && y <= Y && diff[y * w + x] === 0;
  };
  // Amélioration du placement, puis tassement (sert aussi après le recalcul des modules).
  const improve = (CLR: number, glued: string[]) => {
    const sep = (b: Box, x: number, y: number, o: Box) => x + b.w + CLR <= o.x || o.x + o.w + CLR <= x || y + b.h + CLR <= o.y || o.y + o.h + CLR <= y;
    const free = (b: Box, x: number, y: number, except?: Box) => x >= 0 && y >= 0 && boxes.every((o) => !o.placed || o === b || o === except || sep(b, x, y, o));
    // Amélioration : chaque module est retiré puis reposé (position et rotation) là où surface + 10 × distance
    // entre ses ports et ceux de ses partenaires est la plus faible ; tant que ça s'améliore.
    const portOf = (o: Box, item: string, role: "entrée" | "sortie") => {
      const end = endOf(o, item, role);
      return end ? { x: o.x + end.x + STEP[end.dir].x, y: o.y + end.y + STEP[end.dir].y } : { x: o.x + o.w / 2, y: o.y + o.h / 2 };
    };
    // Liaisons de chaque module, dans l'ordre des liaisons du plan (comme `linkDist`).
    const edgesOf = new Map(boxes.map((b) => [b.key, edgesAll.filter((e) => !e.loop && (e.from === b.key || e.to === b.key))]));
    for (let pass = 0; pass < 4; pass++) {
      let improved = false;
      for (const b of boxes) {
        if (glued.some((g) => g.endsWith(`>${b.key}`) || g.startsWith(`${b.key}>`))) continue;
        const others = boxes.filter((o) => o !== b);
        // S27 bis : ce qui ne bouge pas pendant que `b` cherche sa place est calculé une fois (étendue des autres
        // modules, ports ou collecteurs des partenaires) ; ce qui bouge avec `b` est calculé une fois par rotation
        // puis décalé. Mêmes positions, même ordre, mêmes scores (mêmes opérations sur des entiers et des demis) que
        // `bbox` + `linkDist` d'avant : le placement trouvé ne change pas.
        let oW = -Infinity;
        let oH = -Infinity;
        let oX0 = Infinity;
        let oY0 = Infinity;
        for (const o of others) {
          oW = Math.max(oW, o.x + o.w);
          oH = Math.max(oH, o.y + o.h);
          oX0 = Math.min(oX0, o.x);
          oY0 = Math.min(oY0, o.y);
        }
        const edges = edgesOf.get(b.key)!;
        type Side = { mine: true; rel: Rect | Pt } | { mine: false; at: Rect | Pt };
        let sides: [Side, Side][] = [];
        const sideOf = (o: Box, item: string, role: "entrée" | "sortie"): Side => {
          if (o !== b) return { mine: false, at: useCollectors ? collRect(o, item, role) : portOf(o, item, role) };
          // Relatif à (0, 0) : le module est remis à sa place juste après.
          const [x0, y0] = [b.x, b.y];
          [b.x, b.y] = [0, 0];
          const rel = useCollectors ? collRect(b, item, role) : portOf(b, item, role);
          [b.x, b.y] = [x0, y0];
          return { mine: true, rel };
        };
        const prepare = () => {
          sides = edges.map((e) => [sideOf(byKey.get(e.from)!, e.item, "sortie"), sideOf(byKey.get(e.to)!, e.item, "entrée")]);
        };
        const rectAt = (s: Side, x: number, y: number): Rect => {
          if (!s.mine) return s.at as Rect;
          const r = s.rel as Rect;
          return { x0: x + r.x0, y0: y + r.y0, x1: x + r.x1, y1: y + r.y1 };
        };
        const ptAt = (s: Side, x: number, y: number): Pt => {
          if (!s.mine) return s.at as Pt;
          const p = s.rel as Pt;
          return { x: x + p.x, y: y + p.y };
        };
        const scoreAt = (x: number, y: number) => {
          const W = Math.max(x + b.w, oW);
          const H = Math.max(y + b.h, oH);
          const X0 = Math.min(x, oX0);
          const Y0 = Math.min(y, oY0);
          const area = (W - X0) * (H - Y0);
          const over = Math.max(0, W - X0 - PLOT.w) + Math.max(0, H - Y0 - PLOT.h);
          let sum = 0;
          for (const [s1, s2] of sides) {
            if (useCollectors) sum += rectGap(rectAt(s1, x, y), rectAt(s2, x, y));
            else {
              const a = ptAt(s1, x, y);
              const c = ptAt(s2, x, y);
              sum += Math.abs(a.x - c.x) + Math.abs(a.y - c.y);
            }
          }
          return area + 4000 * over + 10 * sum;
        };
        prepare();
        const start = { x: b.x, y: b.y, r: b.rot, score: scoreAt(b.x, b.y) };
        let best = start;
        const curW = Math.max(0, oW);
        const curH = Math.max(0, oH);
        for (const r of b.variants.length || b.asm ? [0, 1, 2, 3] : [0]) {
          setRot(b, r);
          prepare();
          const ok = freeMap(
            b,
            boxes.filter((o) => o.placed && o !== b),
            CLR,
            curW + CLR,
            curH + CLR,
          );
          for (let x = 0; x <= curW + CLR; x++)
            for (let y = 0; y <= curH + CLR; y++) {
              if (!ok(x, y)) continue;
              const sc = scoreAt(x, y);
              if (sc < best.score - 1e-9) best = { x, y, r, score: sc };
            }
        }
        setRot(b, best.r);
        [b.x, b.y] = [best.x, best.y];
        if (best !== start) improved = true;
      }
      if (!improved) break;
    }
    // Tassement : chaque module glisse vers le haut et la gauche tant que c'est libre.
    for (let moved = true, guard = 0; moved && guard < 50; guard++) {
      moved = false;
      for (const b of boxes) {
        if (glued.some((g) => g.endsWith(`>${b.key}`) || g.startsWith(`${b.key}>`))) continue;
        while (free(b, b.x, b.y - 1)) [b.y, moved] = [b.y - 1, true];
        while (free(b, b.x - 1, b.y)) [b.x, moved] = [b.x - 1, true];
      }
    }
  };
  // S56, BAS-11 (Q4) : la sortie d'une étape collée à un port d'entrée de la machine suivante, sans tuyau. Seul ce
  // que la machine suivante consomme passe ; le surplus fait un bouchon (le fournisseur ralentit). Une machine de
  // chaque côté ; essayé seulement avec le bac à sable pour vérifier que chacune reçoit tout.
  type Touch = { a: ModulePlan; adx: number; ady: number; b: ModulePlan; r: number; ox: number; oy: number; at: Pt; dir: Dir };
  const touchMemo = new WeakMap<ModulePlan, Map<string, Touch | null>>();
  const touchOf = (p: Box, b: Box, item: string): Touch | null => {
    const pm = p.mod;
    if (!input.sb || !pm || !p.req || !b.req || pm.count !== 1 || pm.folds !== 1 || !pm.config || pm.config.assign.some((a) => a.shared)) return null;
    if ((input.evac ?? []).some((ev) => ev.from === p.key && ev.item === item)) return null;
    const memo = touchMemo.get(pm) ?? new Map<string, Touch | null>();
    touchMemo.set(pm, memo);
    const mk = `${b.key}|${item}`;
    if (memo.has(mk)) return memo.get(mk)!;
    memo.set(mk, null);
    const outA = pm.config.assign.find((a) => a.item === item && a.role === "sortie");
    const runA = runFor(input.sb, p.req);
    const runB = runFor(input.sb, b.req);
    if (!outA || !runA || !runB) return null;
    const { m: a, dx: adx, dy: ady } = withoutNet(pm, item, "sortie", p.req, cat, name);
    const p0 = a.machines[0]!.ports.find((q) => q.index === outA.port)!;
    const cellsOf = (m: ModulePlan, ox = 0, oy = 0) => [
      ...m.machines.flatMap((q) => q.cells),
      ...m.pieces,
      ...m.poles.flatMap((q) => Array.from({ length: q.w * q.h }, (_, i) => ({ x: q.x + (i % q.w), y: q.y + Math.floor(i / q.w) }))),
    ].map((c) => `${c.x + ox},${c.y + oy}`);
    const occA = new Set(cellsOf(a));
    const tries: (Touch & { area: number })[] = [];
    b.variants.forEach((v, r) => {
      if (v.count !== 1 || v.folds !== 1 || !v.config || v.config.assign.some((x) => x.shared) || !v.nets.some((n) => n.item === item && n.role === "entrée")) return;
      const bm = withoutNet(v, item, "entrée", b.req!, cat, name).m;
      for (const q of bm.machines[0]!.ports) {
        // N'importe quel port du même type, même un port de sortie : le flux se règle d'un bouton à l'autre (BAS-12).
        if (q.type !== p0.type || q.facing !== OPPOSITE[p0.facing]) continue;
        // La case du bord de B, voisine du port, vient sur la case que touche le port de sortie de A.
        const ox = p0.cell.x - (q.cell.x - STEP[q.facing].x);
        const oy = p0.cell.y - (q.cell.y - STEP[q.facing].y);
        if (cellsOf(bm, ox, oy).some((k) => occA.has(k))) continue;
        const x0 = Math.min(0, ox), y0 = Math.min(0, oy);
        const area = (Math.max(a.width, ox + bm.width) - x0) * (Math.max(a.height, oy + bm.height) - y0);
        tries.push({ a, adx, ady, b: bm, r, ox, oy, at: p0.cell, dir: p0.facing, area });
      }
    });
    for (const t of tries.sort((u, v) => u.area - v.area).slice(0, 12)) {
      const conv = layoutFromModules([{ m: t.a, x: 0, y: 0 }, { m: t.b, x: t.ox, y: t.oy }], checkCatalog(input.sb));
      const fa = feedsOf(t.a), fb = feedsOf(t.b, t.ox, t.oy);
      if (conv.skipped.length || !allKnown(input.sb, conv.layout) || !fa || !fb) continue;
      const start = conv.starts[1]!;
      const route = touchRoute(input.sb, conv.layout.blocks, { x: t.at.x, y: t.at.y, dir: t.dir });
      if (!route) continue;
      const ck = checkLayout(input.sb, { ...conv.layout, routes: [route] }, [...fa, ...fb], (blk) => (blk.id === pm.machine && blk.u < start ? runA : blk.id === b.req!.machine && blk.u >= start ? runB : undefined), true);
      if (ck.ok) {
        memo.set(mk, t);
        return t;
      }
    }
    return null;
  };
  let touchAt: FactoryPlan["touches"] = [];
  const place = (CLR: number, wDist: number, bySize: boolean) => {
    for (const b of boxes) b.placed = false;
    const glued: string[] = [];
    touchAt = [];
    const sep = (b: Box, x: number, y: number, o: Box) => x + b.w + CLR <= o.x || o.x + o.w + CLR <= x || y + b.h + CLR <= o.y || o.y + o.h + CLR <= y;
    const free = (b: Box, x: number, y: number, except?: Box) => x >= 0 && y >= 0 && boxes.every((o) => !o.placed || o === b || o === except || sep(b, x, y, o));
    const order = [...boxes].sort((a, b) => (bySize ? b.w * b.h - a.w * a.h || a.col - b.col : a.col - b.col || b.w * b.h - a.w * a.h));
    for (const b of boxes) setRot(b, 0);
    for (const b of order) {
      const placed = boxes.filter((o) => o.placed);
      const prods = producers(b.key);
      if (glue && !(input.lines ?? []).some((l) => l.item === prods[0]?.e.item) && prods.length === 1 && edgesAll.filter((e) => e.from === prods[0]!.e.from).length === 1) {
        const { e, p } = prods[0]!;
        const t = p.placed ? touchOf(p, b, e.item) : null;
        if (t) {
          const keep = { mod: b.mod, rot: b.rot, w: b.w, h: b.h };
          Object.assign(b, { rot: t.r, mod: t.b, w: t.b.width, h: t.b.height });
          const [ax, ay] = [p.x + t.adx, p.y + t.ady];
          if (free(b, ax + t.ox, ay + t.oy, p)) {
            Object.assign(p, { mod: t.a, x: ax, y: ay, w: t.a.width, h: t.a.height });
            Object.assign(b, { x: ax + t.ox, y: ay + t.oy, placed: true });
            glued.push(`${p.key}>${b.key}`);
            touchAt.push({ from: p.key, to: b.key, item: e.item, x: t.at.x, y: t.at.y, dir: t.dir });
            continue;
          }
          Object.assign(b, keep);
        }
        const out = endOf(p, e.item, "sortie");
        const inn = endOf(b, e.item, "entrée");
        if (out && inn && out.dir === "E" && inn.dir === "W") {
          const x = p.x + p.w;
          const y = p.y + out.y - inn.y;
          if (free(b, x, y, p)) {
            Object.assign(b, { x, y, placed: true });
            glued.push(`${p.key}>${b.key}`);
            continue;
          }
        }
      }
      // Toutes les positions de la grille autour de ce qui est posé : la plus serrée, près des fournisseurs.
      const curW = placed.length ? Math.max(...placed.map((o) => o.x + o.w)) : 0;
      const curH = placed.length ? Math.max(...placed.map((o) => o.y + o.h)) : 0;
      // Liaisons avec ce qui est déjà posé, dans les deux sens : distance entre les vrais ports (sortie du
      // fournisseur, entrée du client), pour chaque rotation du module.
      const links = edgesAll
        .filter((e) => !e.loop && ((e.to === b.key && byKey.get(e.from)!.placed) || (e.from === b.key && byKey.get(e.to)!.placed)))
        .map((e) => ({ e, other: byKey.get(e.to === b.key ? e.from : e.to)!, mine: e.to === b.key ? ("entrée" as const) : ("sortie" as const) }));
      const portAt = (o: Box, item: string, role: "entrée" | "sortie") => {
        const end = endOf(o, item, role);
        return end ? { x: o.x + end.x + STEP[end.dir].x, y: o.y + end.y + STEP[end.dir].y } : { x: o.x + o.w / 2, y: o.y + o.h / 2 };
      };
      const fixed = links.map((l) => portAt(l.other, l.e.item, l.mine === "entrée" ? "sortie" : "entrée"));
      let best: [number, number, number] = [0, 0, 0];
      let bestScore = Infinity;
      for (const r of b.variants.length || b.asm ? [0, 1, 2, 3] : [0]) {
        setRot(b, r);
        // S42 : décalage du port de chaque liaison, calculé une fois par rotation (plus d'objet par case).
        const offs = links.map((l) => {
          const end = endOf(b, l.e.item, l.mine);
          return end ? { x: end.x + STEP[end.dir].x, y: end.y + STEP[end.dir].y } : { x: b.w / 2, y: b.h / 2 };
        });
        const ok = freeMap(b, placed, CLR, curW + CLR, curH + CLR); // S27 bis : même règle que `free`, lue en O(1)
        for (let x = 0; x <= curW + CLR; x++) {
          for (let y = 0; y <= curH + CLR; y++) {
            if (!ok(x, y)) continue;
            const W = Math.max(x + b.w, curW);
            const H = Math.max(y + b.h, curH);
            const over = Math.max(0, W - PLOT.w) + Math.max(0, H - PLOT.h);
            const base = W * H + 4000 * over;
            // S42 : la distance ne fait qu'ajouter ; une case déjà battue sans elle est sautée (même choix).
            if (wDist >= 0 && base >= bestScore) continue;
            let dist = 0;
            for (let i = 0; i < offs.length; i++) {
              const o = offs[i]!;
              const f = fixed[i]!;
              dist += Math.abs(x + o.x - f.x) + Math.abs(y + o.y - f.y);
            }
            const score = base + wDist * dist;
            if (score < bestScore) [best, bestScore] = [[x, y, r], score];
          }
        }
      }
      setRot(b, best[2]);
      Object.assign(b, { x: best[0], y: best[1], placed: true });
    }
    improve(CLR, glued);
    return glued;
  };

  // ------------------------------------------------------------ tuyaux (vrai routeur), plusieurs essais
  let glued: string[] = [];
  let grid = new Grid();
  let nets: FactoryNet[] = [];
  let problems: Message[] = [];
  let W = 0;
  let H = 0;
  let CLRused = 0;
  // Cases à l'intérieur d'un module : on peut y passer (entre les machines), mais on préfère les couloirs.
  // Une case par octet sur la largeur de l'usine (S27 bis : plus rapide qu'un ensemble de textes « x,y »).
  let inside = { w: 0, cells: new Uint8Array(0) };
  const isInside = (x: number, y: number) => x >= 0 && x < inside.w && inside.cells[y * inside.w + x] === 1;
  // S27 bis : mémoire de travail du chercheur, gardée d'un appel à l'autre. Chaque appel prend une nouvelle
  // génération : une valeur notée d'une autre génération compte comme absente (rien à vider entre deux appels).
  // Par case du cadre : ce que la grille y porte (lu une fois par appel, la grille ne change pas pendant la
  // recherche) et la distance à l'arrivée la plus proche ; par état (case, sens, croisement) : le meilleur coût.
  let gen = 0;
  let cellSeen = new Uint32Array(0);
  let cellInfo = new Uint8Array(0);
  let hSeen = new Uint32Array(0);
  let hMemo = new Float64Array(0);
  let stateSeen = new Uint32Array(0);
  let stateBest = new Float64Array(0);
  // Nœuds de la recherche (case, sens, croisement, coûts, nœud précédent, départ) et tas des nœuds en attente.
  let nX = new Int32Array(1 << 16);
  let nY = new Int32Array(1 << 16);
  let nD = new Uint8Array(1 << 16);
  let nCross = new Uint8Array(1 << 16);
  let nG = new Float64Array(1 << 16);
  let nF = new Float64Array(1 << 16);
  let nPrev = new Int32Array(1 << 16);
  let nRoot = new Int32Array(1 << 16);
  let heap = new Int32Array(1 << 16);
  const growNodes = () => {
    const more = <T extends Int32Array | Uint8Array | Float64Array>(a: T): T => {
      const b = new (a.constructor as new (n: number) => T)(a.length * 2);
      b.set(a);
      return b;
    };
    [nX, nY, nPrev, nRoot, heap] = [more(nX), more(nY), more(nPrev), more(nRoot), more(heap)];
    [nD, nCross] = [more(nD), more(nCross)];
    [nG, nF] = [more(nG), more(nF)];
  };
  const OCCUPIED = 1;
  const GOAL = 2; // case d'arrivée : un tuyau du réseau, sans croisement, avec un côté libre
  const CROSS_NS = 4; // tuyau droit d'un autre réseau, traversable en allant vers le nord ou le sud
  const CROSS_EW = 8; // … en allant vers l'est ou l'ouest
  const INSIDE = 16;
  // Liaison à départs multiples (A*) : d'une case de `from` (par un côté libre) vers une case de `to` ;
  // croisements à angle droit. Renvoie les cases du chemin posé, ou null.
  const connect = (net: string, from: Set<string>, to: Set<string>, bounds: Rect): string[] | null => {
    const cellOf = (k: string) => {
      const [x, y] = k.split(",").map(Number) as [number, number];
      return { x, y };
    };
    const tb = [...to].map(cellOf);
    const tx = Int32Array.from(tb, (t) => t.x);
    const ty = Int32Array.from(tb, (t) => t.y);
    const bw = bounds.x1 - bounds.x0 + 1;
    const area = bw * (bounds.y1 - bounds.y0 + 1);
    if (cellSeen.length < area) {
      cellSeen = new Uint32Array(area);
      cellInfo = new Uint8Array(area);
      hSeen = new Uint32Array(area);
      hMemo = new Float64Array(area);
      stateSeen = new Uint32Array(area * 8);
      stateBest = new Float64Array(area * 8);
      gen = 0;
    }
    gen++;
    /** Ce que porte la case (x, y) du cadre, d'indice i. */
    const info = (x: number, y: number, i: number): number => {
      if (cellSeen[i] === gen) return cellInfo[i]!;
      const k = `${x},${y}`;
      const o = grid.cells.get(k);
      let v = 0;
      if (o) {
        v = OCCUPIED;
        if (o.kind === "tuyau" && !o.cross) {
          if (o.net === net) {
            if (o.links.size < 4 && to.has(k)) v |= GOAL;
          } else if (o.links.size === 2) {
            if (o.links.has("E") && o.links.has("W")) v |= CROSS_NS;
            if (o.links.has("N") && o.links.has("S")) v |= CROSS_EW;
          }
        }
      }
      if (isInside(x, y)) v |= INSIDE;
      cellSeen[i] = gen;
      cellInfo[i] = v;
      return v;
    };
    // Distance (sans obstacle) à la case d'arrivée la plus proche : calculée une fois par case.
    const h = (x: number, y: number, i: number): number => {
      if (hSeen[i] === gen) return hMemo[i]!;
      let m = Infinity;
      for (let t = 0; t < tx.length; t++) m = Math.min(m, Math.abs(tx[t]! - x) + Math.abs(ty[t]! - y));
      hSeen[i] = gen;
      hMemo[i] = m;
      return m;
    };
    // S27 bis : les nœuds de la recherche sont des indices dans des tableaux, croissants dans l'ordre de création,
    // et la file de priorité un tas de ces indices : le plus petit f, à égalité le premier entré (le même ordre
    // que la recherche linéaire d'avant, en temps logarithmique ; un nœud entre dans la file dès sa création).
    let count = 0;
    let size = 0;
    const roots: string[] = [];
    const node = (x: number, y: number, d: number, g: number, f: number, prev: number, crossing: boolean, root: number): number => {
      if (count === nX.length) growNodes();
      const id = count++;
      nX[id] = x;
      nY[id] = y;
      nD[id] = d;
      nCross[id] = crossing ? 1 : 0;
      nG[id] = g;
      nF[id] = f;
      nPrev[id] = prev;
      nRoot[id] = root;
      return id;
    };
    const before = (a: number, b: number) => nF[a]! < nF[b]! || (nF[a] === nF[b] && a < b);
    const push = (id: number) => {
      let i = size++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        const q = heap[p]!;
        if (!before(id, q)) break;
        heap[i] = q;
        i = p;
      }
      heap[i] = id;
    };
    const pop = (): number => {
      const top = heap[0]!;
      const x = heap[--size]!;
      if (size) {
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          if (l >= size) break;
          const c = l + 1 < size && before(heap[l + 1]!, heap[l]!) ? l + 1 : l;
          if (!before(heap[c]!, x)) break;
          heap[i] = heap[c]!;
          i = c;
        }
        heap[i] = x;
      }
      return top;
    };
    const pipeOk = (k: string) => {
      const o = grid.cells.get(k);
      return o?.kind === "tuyau" && o.net === net && !o.cross && o.links.size < 4;
    };
    const stepCost = (v: number) => 1 + (v & INSIDE ? 0.8 : 0);
    for (const k of from) {
      if (!pipeOk(k)) continue;
      const c = cellOf(k);
      const links = (grid.cells.get(k) as { links: Set<Dir> }).links;
      for (let d = 0; d < 4; d++) {
        if (links.has(DIRS[d]!)) continue;
        const nx = c.x + DX[d]!;
        const ny = c.y + DY[d]!;
        if (nx < bounds.x0 || ny < bounds.y0 || nx > bounds.x1 || ny > bounds.y1) continue;
        const i = (ny - bounds.y0) * bw + (nx - bounds.x0);
        const v = info(nx, ny, i);
        if (v & GOAL) {
          grid.link(c, DIRS[d]!, net);
          grid.link({ x: nx, y: ny }, OPPOSITE[DIRS[d]!], net);
          return [];
        }
        if (!roots.length || roots.at(-1) !== k) roots.push(k);
        if (v & OCCUPIED) {
          if (v & (d % 2 ? CROSS_EW : CROSS_NS)) push(node(nx, ny, d, 9, 9 + h(nx, ny, i), -1, true, roots.length - 1));
          continue;
        }
        push(node(nx, ny, d, stepCost(v), stepCost(v) + h(nx, ny, i), -1, false, roots.length - 1));
      }
    }
    let found = -1;
    for (let guard = 0; size && guard < 400_000; guard++) {
      const cur = pop();
      if (found >= 0 && nF[cur]! >= nG[found]!) break;
      const cd = nD[cur]!;
      const cx = nX[cur]!;
      const cy = nY[cur]!;
      const cg = nG[cur]!;
      for (const d of nCross[cur] ? AHEAD[cd]! : FORWARD[cd]!) {
        const nx = cx + DX[d]!;
        const ny = cy + DY[d]!;
        if (nx < bounds.x0 || ny < bounds.y0 || nx > bounds.x1 || ny > bounds.y1) continue;
        const i = (ny - bounds.y0) * bw + (nx - bounds.x0);
        const v = info(nx, ny, i);
        const turn = d !== cd ? 0.6 : 0;
        if (v & GOAL) {
          const gg = cg + 1 + turn;
          if (found < 0 || gg < nG[found]!) found = node(nx, ny, d, gg, gg, cur, false, nRoot[cur]!);
          continue;
        }
        let crossing = false;
        if (v & OCCUPIED) {
          if (!(v & (d % 2 ? CROSS_EW : CROSS_NS))) continue;
          crossing = true;
        }
        const gg = cg + stepCost(v) + turn + (crossing ? 8 : 0);
        const s = i * 8 + d * 2 + (crossing ? 1 : 0);
        if (stateSeen[s] === gen && stateBest[s]! <= gg) continue;
        stateSeen[s] = gen;
        stateBest[s] = gg;
        push(node(nx, ny, d, gg, gg + h(nx, ny, i), cur, crossing, nRoot[cur]!));
      }
    }
    if (found < 0) return null;
    const path: number[] = [];
    for (let n = found; n >= 0; n = nPrev[n]!) path.unshift(n);
    let prev: Pt = cellOf(roots[nRoot[path[0]!]!]!);
    const cells: string[] = [];
    for (const n of path) {
      const c = { x: nX[n]!, y: nY[n]! };
      const d = DIRS[nD[n]!]!;
      grid.link(prev, d, net);
      grid.link(c, OPPOSITE[d], net);
      prev = c;
      if (n !== path.at(-1)) cells.push(`${c.x},${c.y}`);
    }
    return cells;
  };
  // Usine entière : sur le collecteur de chaque ressource (la rangée d'un module simple, le tuyau principal d'un
  // module replié), un seul point de raccordement : toute la production y converge, puis un seul tuyau sort et
  // se divise dehors vers les clients. Côté client, une seule arrivée sur son collecteur.
  let tapLog: string[] = [];
  let firstEdges: string[] = []; // liaisons à tracer d'abord (celles qui ont échoué au tour précédent)
  let failedEdges: string[] = [];
  /** Cases du collecteur d'une ressource (coordonnées de l'usine), rebaptisées au nom de la liaison. */
  const collector = (b: Box, item: string, role: "entrée" | "sortie", id: string, line = 0): Set<string> => {
    const out = new Set<string>();
    const base = b.variants[0];
    if (!base) return out;
    const n = base.nets.filter((x) => x.role === role && x.item === item)[line];
    if (!n) return out;
    let cells: Pt[] = [];
    if (n.via && n.end) cells = [{ x: n.end.x, y: n.end.y }];
    else if (base.folds > 1 && n.end) cells = base.pieces.filter((pc) => pc.x === n.end!.x && (pc.net === n.id || pc.crossNet === n.id)).map((pc) => ({ x: pc.x, y: pc.y }));
    else if (n.lane) for (let x = n.lane.x0; x <= n.lane.x1; x++) cells.push({ x, y: n.lane.y });
    const own = `${b.key}~${n.id}`;
    for (const c of cells) {
      const q = turnCell(c, base.width, base.height, b.rot);
      const k = `${b.x + q.x},${b.y + q.y}`;
      const o = grid.cells.get(k);
      if (o?.kind !== "tuyau") continue;
      if (o.net === own) o.net = id;
      else if (o.cross?.net === own) o.cross.net = id;
      else continue;
      out.add(k);
    }
    return out;
  };
  /** Ensemble modulaire : la case devant son bout, prise par la liaison (vide : pas de bout, ou case déjà prise). */
  const asmTap = (b: Box, item: string, role: "entrée" | "sortie", id: string): Set<string> => {
    const end = b.asm ? endOf(b, item, role) : null;
    if (!end) return new Set();
    const a = anchorAbs(b, end);
    const o = grid.cells.get(`${a.x},${a.y}`);
    if (o && !(o.kind === "tuyau" && o.net === id)) return new Set();
    if (!o) grid.link(a, OPPOSITE[end.dir], id);
    return new Set([`${a.x},${a.y}`]);
  };
  let through = false;
  // ------------------------------------------------------------ lignes, fusions et Overflow Gates
  const lineItems = new Map((input.lines ?? []).map((l) => [l.item, l]));
  const lined = (item: string) => lineItems.has(item);
  /** Liaison → réseau : plusieurs sources d'un même client (fusion) partagent un réseau, si un tuyau y suffit. */
  const netIds = new Map<FactoryEdge, string>();
  {
    const up = new Map<string, string>();
    const find = (k: string): string => (up.has(k) ? find(up.get(k)!) : k);
    for (const e of edgesAll) {
      const [a, b] = [find(`+${e.from}:${e.item}`), find(`-${e.to}:${e.item}`)];
      if (a !== b) up.set(b, a);
    }
    const total = new Map<string, number>();
    const first = new Map<string, string>();
    for (const e of edgesAll) {
      const r = find(`+${e.from}:${e.item}`);
      total.set(r, (total.get(r) ?? 0) + e.perMin / 60);
      if (!first.has(r)) first.set(r, `${e.from}:${e.item}`);
    }
    const kindOf = (item: string) => input.steps.flatMap((s) => [...(s.req?.inputs ?? []), ...(s.req?.outputs ?? [])]).find((f) => f.item === item)?.fluid;
    for (const e of edgesAll) {
      const r = find(`+${e.from}:${e.item}`);
      const cap = Math.max(0, ...cat.pipes.filter((q) => q.kind === (kindOf(e.item) ? "fluide" : "objet")).map((q) => q.flowPerSec));
      netIds.set(e, total.get(r)! <= cap + 1e-6 ? first.get(r)! : `${e.from}:${e.item}`);
    }
  }
  const netIdOf = (e: FactoryEdge) => netIds.get(e) ?? `${e.from}:${e.item}`;
  const evacNet = (key: string, item: string) => {
    const e = edgesAll.find((q) => q.from === key && q.item === item);
    return e ? netIdOf(e) : `${key}:${item}`;
  };
  /** Ce qui n'a pas pu être tracé au tour précédent, à tracer d'abord : liaisons, tuyaux de ligne. */
  let early = new Set<string>();
  let failedNow = new Set<string>();
  let gates: FactoryGate[] = [];
  const gatePorts = (kind: "objet" | "fluide") => ([0, 1, 2, 3] as Rot[]).map((rot) => (input.gates?.[kind] ? placeBlock("g", input.gates[kind].id, input.gates[kind].entry, 0, 0, rot) : null));
  /** Pose une Overflow Gate sur le tuyau droit `a` → `b` (cases voisines, le flux va de a vers b) ; rend les cases de surplus. */
  const gateAt = (kind: "objet" | "fluide", a: Pt, b: Pt): { g: NonNullable<ReturnType<typeof gatePorts>[number]>; x: number; y: number; from: Pt; to: Pt; sides: { c: Pt; d: Dir }[] } | null => {
    for (const g of gatePorts(kind)) {
      if (!g || g.cells.length !== 2) continue;
      const inP = g.ports.find((q) => q.direction === "entrée")!;
      const outs = g.ports.filter((q) => q.direction === "sortie");
      const main = outs.find((q) => !q.tip) ?? outs.find((q) => q.facing === OPPOSITE[inP.facing])!;
      if (STEP[main.facing].x !== b.x - a.x || STEP[main.facing].y !== b.y - a.y) continue;
      // La case d'entrée touche a.
      const x = a.x - STEP[main.facing].x - inP.cell.x;
      const y = a.y - STEP[main.facing].y - inP.cell.y;
      const at = (c: Pt) => ({ x: c.x + x, y: c.y + y });
      return { g, x: g.x + x, y: g.y + y, from: at(inP.cell), to: at(main.cell), sides: outs.filter((q) => q !== main).map((q) => ({ c: at(q.cell), d: q.facing })) };
    }
    return null;
  };
  /** Un tuyau par ligne, de sa sortie à son arrivée ; le surplus d'une ligne passe à la suivante (Overflow Gate, ou té). */
  const chainRoutes = (bounds: Rect) => {
    gates = [];
    const ck = (c: Pt) => `${c.x},${c.y}`;
    const pt = (k: string): Pt => {
      const [x, y] = k.split(",").map(Number) as [number, number];
      return { x, y };
    };
    const pipeAt = (k: string) => {
      const o = grid.cells.get(k);
      return o?.kind === "tuyau" ? o : null;
    };
    for (const l of lineItems.values()) {
      const prod = byKey.get(l.from);
      if (!prod?.mod) continue;
      let nSrc = 0;
      let nNet = 0;
      const nIn = new Map<string, number>();
      type P = { id: string; line: Chain[number]; src: number; dst: number; cells: string[]; outMax: number; mergeMax: number };
      const chains = l.chains.map((ch) =>
        ch.map((line): P => {
          const dst = line.machines ? (nIn.get(line.client!) ?? 0) : -1;
          if (line.machines) nIn.set(line.client!, dst + 1);
          const id = nNet++ ? `${l.from}:${l.item}#${nNet}` : `${l.from}:${l.item}`;
          return { id, line, src: line.source >= 0 ? nSrc++ : -1, dst, cells: [], outMax: -1, mergeMax: Infinity };
        }),
      );
      const term = (b: Box, role: "entrée" | "sortie", line: number, id: string): { cells: Set<string>; d: Dir | null; at: Pt | null } => {
        const n = b.mod!.nets.filter((q) => q.role === role && name(q.item) === name(l.item))[line];
        // Sans bout (usine entière, module refait) : une prise sur le collecteur de la ligne.
        if (!n?.end) return { cells: through ? collector(b, l.item, role, id, line) : new Set(), d: null, at: null };
        const a = anchorAbs(b, n.end);
        return { cells: new Set([ck(a)]), d: OPPOSITE[n.end.dir], at: a };
      };
      const fail = (p: P) => failedNow.add(p.id) && problems.push(msg("fac.unrouted", { item: name(l.item), from: l.from, to: p.line.client ?? l.from }));
      const all = chains.flat();
      const T = new Map<P, { s: ReturnType<typeof term> | null; d: ReturnType<typeof term> | null }>();
      for (const p of all) {
        const s = p.src >= 0 ? term(prod, "sortie", p.src, p.id) : null;
        const d = p.dst >= 0 && byKey.get(p.line.client!)?.mod ? term(byKey.get(p.line.client!)!, "entrée", p.dst, p.id) : null;
        T.set(p, { s, d });
        if (s?.at) grid.reserve(s.at, p.id);
        if (d?.at) grid.reserve(d.at, p.id);
      }
      for (const ch of chains)
        ch.forEach((p, i) => {
          // Moyenne qui passe : ce que la ligne sert, et ce que les suivantes attendent d'elle.
          const later = ch.slice(i + 1).reduce((t, q) => t + q.line.demand - (q.src >= 0 ? (l.flows?.[q.src] ?? l.perSource) : 0), 0);
          const load = p.line.demand + Math.max(0, later);
          nets.push({ id: p.id, item: l.item, perMin: Math.min(l.cap, load) * 60, from: l.from, to: p.line.client && p.line.machines ? [p.line.client] : [], cap: l.cap });
        });
      // Le réseau `id`, limité aux cases `only` pendant `f` (le reste du réseau est caché).
      const limited = <R,>(id: string, only: Set<string>, f: () => R): R => {
        const hidden: { net: string }[] = [];
        for (const [k, o] of grid.cells) {
          if (o.kind !== "tuyau") continue;
          if (o.net === id && !only.has(k)) (o.net = "~"), hidden.push(o);
          if (o.cross?.net === id) (o.cross.net = "~"), hidden.push(o.cross);
        }
        const r = f();
        for (const o of hidden) o.net = id;
        return r;
      };
      const routeFrom = (p: P, t: NonNullable<ReturnType<typeof term>>, goal: Set<string>): string[] | null => {
        if (!t.at) return through && t.cells.size && goal.size ? connect(p.id, t.cells, goal, bounds) : null;
        const g0 = pt([...goal][0]!);
        const trace: Pt[] = [];
        return limited(p.id, goal, () => route(grid, p.id, t.at!, t.d!, bounds, (q) => (goal.size === 1 ? Math.abs(q.x - g0.x) + Math.abs(q.y - g0.y) : 0), trace)) ? trace.map(ck) : null;
      };
      // Tuyaux entiers d'abord : sortie et arrivée connues.
      for (const p of [...[...early].flatMap((id) => all.filter((q) => q.id === id)), ...all.filter((q) => !early.has(q.id))]) {
        const { s, d } = T.get(p)!;
        if (!s || !d) continue;
        if (s.at) grid.link(s.at, s.d!, p.id);
        const way = s.cells.size ? routeFrom(p, d, s.cells) : null;
        if (way) p.cells = [...way].reverse();
        else fail(p);
      }
      const plain = (k: string) => {
        const o = pipeAt(k);
        return !!o && !o.cross && o.links.size < 4;
      };
      for (const ch of chains)
        for (let i = 0; i < ch.length - 1; i++) {
          const p = ch[i]!;
          const q = ch[i + 1]!;
          const tq = T.get(q)!;
          // Où le surplus arrive : le tuyau suivant, avant sa propre Gate (les deux premiers tiers de son trajet).
          const entry = new Set(q.cells.filter((k, n) => plain(k) && (i + 2 >= ch.length || n <= q.cells.length * 0.66)));
          if (p.src >= 0 && p.dst < 0) {
            // Sortie sans arrivée à elle : elle rejoint le tuyau suivant.
            const ts = T.get(p)!.s!;
            const renamed = [...entry].map((k) => pipeAt(k)!);
            for (const o of renamed) o.net = p.id;
            const way = entry.size ? routeFrom(p, ts, entry) : null;
            for (const o of renamed) o.net = q.id;
            if (!way) fail(p);
            else {
              p.cells = way;
              const at = q.cells.indexOf(way.at(-1)!);
              if (at >= 0) q.outMax = Math.max(q.outMax, at);
            }
            continue;
          }
          let ok = false;
          // La Gate le plus près possible de l'arrivée, après tout apport.
          for (let n = p.cells.length - 3, tries = 0; n >= Math.max(1, p.outMax + 1) && !ok && tries < 40; n--, tries++) {
            const [k0, k1, k2, k3] = [p.cells[n - 1]!, p.cells[n]!, p.cells[n + 1]!, p.cells[n + 2]!];
            const line = [k0, k1, k2, k3].map(pt);
            const dx = line[1]!.x - line[0]!.x;
            const dy = line[1]!.y - line[0]!.y;
            if (line.some((c, m) => m && (c.x - line[m - 1]!.x !== dx || c.y - line[m - 1]!.y !== dy))) continue;
            const o1 = pipeAt(k1);
            const o2 = pipeAt(k2);
            if (!o1 || !o2 || o1.cross || o2.cross || o1.links.size !== 2 || o2.links.size !== 2 || !plain(k0) || !plain(k3) || o1.net !== p.id) continue;
            const g = l.gate ? gateAt(l.kind, line[1]!, line[2]!) : null;
            if (l.gate && (!g || ck(g.from) !== k0 || ck(g.to) !== k3)) continue;
            const sides: { c: Pt; d: Dir }[] = g ? g.sides : (dx ? (["N", "S"] as Dir[]) : (["E", "W"] as Dir[])).map((d) => ({ c: { x: line[1]!.x + STEP[d].x, y: line[1]!.y + STEP[d].y }, d }));
            for (const sd of sides) {
              const sk = ck(sd.c);
              const there = grid.cells.get(sk);
              const keep = [grid.cells.get(k1)!, grid.cells.get(k2)!] as const;
              if (g) for (const k of [k1, k2]) grid.cells.set(k, { kind: "bloc", owner: "~gate" });
              else grid.link(line[1]!, sd.d, p.id);
              const undo = () => {
                if (g) {
                  grid.cells.set(k1, keep[0]);
                  grid.cells.set(k2, keep[1]);
                } else o1.links.delete(sd.d);
              };
              const back = OPPOSITE[sd.d];
              if (q.src < 0) {
                // Ligne sans sortie : elle part d'ici.
                if (there || !tq.d) {
                  undo();
                  continue;
                }
                grid.link(sd.c, back, q.id);
                const way = routeFrom(q, tq.d, new Set([sk]));
                if (!way) {
                  grid.cells.delete(sk);
                  undo();
                  continue;
                }
                q.cells = [...new Set([sk, ...[...way].reverse()])];
                ok = true;
              } else if (entry.has(sk)) {
                grid.link(sd.c, back, q.id);
                q.outMax = Math.max(q.outMax, q.cells.indexOf(sk));
                ok = true;
              } else if (!there && entry.size) {
                grid.reserve(sd.c, q.id);
                const tr: Pt[] = [];
                const goal = pt([...entry][0]!);
                if (!limited(q.id, entry, () => route(grid, q.id, sd.c, back, bounds, () => 0 * goal.x, tr))) {
                  grid.cells.delete(sk);
                  undo();
                  continue;
                }
                q.outMax = Math.max(q.outMax, q.cells.indexOf(ck(tr.at(-1)!)));
                ok = true;
              } else {
                undo();
                continue;
              }
              if (g) gates.push({ id: input.gates![l.kind]!.id, net: p.id, x: g.x, y: g.y, w: g.g.w, h: g.g.h, rot: g.g.rot, from: g.from, to: g.to, side: sd.c, perSec: Math.max(0, ch.slice(i + 1).reduce((t, r) => t + r.line.demand - (r.src >= 0 ? (l.flows?.[r.src] ?? l.perSource) : 0), 0)) });
              break;
            }
          }
          if (!ok) fail(q);
        }
    }
  };
  const routeTaps = (edges0: FactoryEdge[], bounds: Rect) => {
    const k0 = (e: FactoryEdge) => `${e.from}>${e.to}:${e.item}`;
    const edges = [...edges0.filter((e) => firstEdges.includes(k0(e))), ...edges0.filter((e) => !firstEdges.includes(k0(e)))];
    failedEdges = [];
    tapLog = [];
    inside = { w: W, cells: new Uint8Array(W * H) };
    for (const b of boxes) for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h; j++) if (b.x + i < W && b.y + j < H) inside.cells[(b.y + j) * W + b.x + i] = 1;
    // Les cases devant les bouts des ensembles modulaires sont prises d'avance : aucun autre tuyau n'y passe.
    for (const e of edges) {
      asmTap(byKey.get(e.from)!, e.item, "sortie", netIdOf(e));
      asmTap(byKey.get(e.to)!, e.item, "entrée", netIdOf(e));
    }
    const exits = new Map<string, Set<string>>(); // liaison → cases où un nouveau client peut se brancher
    const joined = new Set<string>();
    for (const e of [...edges.filter((q) => firstEdges.includes(k0(q))), null, ...edges.filter((q) => !firstEdges.includes(k0(q)))]) {
      // Les lignes passent après ce qui avait échoué, avant le reste.
      if (!e) {
        chainRoutes(bounds);
        continue;
      }
      if (lined(e.item)) continue;
      const id = netIdOf(e);
      if (!nets.some((n) => n.id === id)) nets.push({ id, item: e.item, perMin: 0, from: e.from, to: [] });
      const n = nets.find((x) => x.id === id)!;
      n.perMin += e.perMin;
      if (!n.to.includes(e.to)) n.to.push(e.to);
      if (e.from !== n.from && !n.more?.includes(e.from)) n.more = [...(n.more ?? []), e.from];
      const p = byKey.get(e.from)!;
      const c = byKey.get(e.to)!;
      let target = exits.get(id);
      if (!target) {
        // Premier client : on se raccorde au collecteur du fournisseur (une seule prise).
        target = p.mod ? collector(p, e.item, "sortie", id) : asmTap(p, e.item, "sortie", id);
        if (!p.mod && !p.asm) {
          // Arbres (pas encore dessinés) : un départ sur une case libre au bord de leur emplacement.
          const around: { c: Pt; d: Dir }[] = [];
          for (let i = 0; i < p.w; i++) around.push({ c: { x: p.x + i, y: p.y - 1 }, d: "S" }, { c: { x: p.x + i, y: p.y + p.h }, d: "N" });
          for (let j = 0; j < p.h; j++) around.push({ c: { x: p.x - 1, y: p.y + j }, d: "E" }, { c: { x: p.x + p.w, y: p.y + j }, d: "W" });
          const free = around.filter(({ c: q }) => !grid.cells.get(`${q.x},${q.y}`)).sort((u, v) => Math.abs(u.c.x - c.x) + Math.abs(u.c.y - c.y) - (Math.abs(v.c.x - c.x) + Math.abs(v.c.y - c.y)))[0];
          if (free) {
            grid.link(free.c, free.d, id);
            target.add(`${free.c.x},${free.c.y}`);
          }
        }
      }
      // Fusion : une autre source rejoint le réseau déjà tracé ; un client déjà relié ne l'est pas deux fois.
      if (exits.has(id) && !joined.has(`${id}|${e.from}`)) {
        const own = p.mod ? collector(p, e.item, "sortie", id) : asmTap(p, e.item, "sortie", id);
        const way = own.size ? connect(id, own, exits.get(id)!, bounds) : null;
        if (way) for (const k of way) exits.get(id)!.add(k);
        else {
          problems.push(msg("fac.unrouted", { item: name(e.item), from: e.from, to: e.to }));
          failedEdges.push(k0(e));
          continue;
        }
      }
      joined.add(`${id}|${e.from}`);
      if (joined.has(`${id}>${e.to}`)) continue;
      const from = c.mod ? collector(c, e.item, "entrée", id) : asmTap(c, e.item, "entrée", id);
      const path = from.size && target.size ? connect(id, from, target, bounds) : null;
      if (!path) {
        problems.push(msg("fac.unrouted", { item: name(e.item), from: e.from, to: e.to }));
        failedEdges.push(k0(e));
        continue;
      }
      tapLog.push(`${name(e.item)} ${e.from}->${e.to} : ${path.length} cases ajoutées ; écart des collecteurs ${rectGap(collRect(p, e.item, "sortie"), collRect(c, e.item, "entrée"))}`);
      joined.add(`${id}>${e.to}`);
      // Les clients suivants se branchent sur le tuyau sorti du module, jamais sur le collecteur.
      if (!exits.has(id)) exits.set(id, new Set(path));
      else for (const k of path) exits.get(id)!.add(k);
    }
  };
  // `through` (usine entière) : les tuyaux entre modules peuvent passer entre les machines d'un module et
  // croiser ses collecteurs à angle droit ; sinon, ils contournent chaque module entier.
  const routeBetweenOnce = () => {
    grid = new Grid();
    nets = [];
    problems = [];
    gates = [];
    for (const b of boxes) {
      if (!through || !b.mod) {
        for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h; j++) grid.block({ x: b.x + i, y: b.y + j }, b.key);
        continue;
      }
      for (const m of b.mod.machines) for (const c of m.cells) grid.block({ x: b.x + c.x, y: b.y + c.y }, b.key);
      for (const pc of b.mod.pieces) {
        const own = (net: string) => `${b.key}~${net}`;
        grid.cells.set(`${b.x + pc.x},${b.y + pc.y}`, { kind: "tuyau", net: own(pc.net), links: new Set(pc.links), ...(pc.crossNet ? { cross: { net: own(pc.crossNet), links: new Set(pc.crossLinks ?? []) } } : {}) });
      }
      // Bout d'un passage entre deux machines : ouvert, pour que le tuyau vers les voisins s'y raccorde.
      for (const n of b.mod.nets) {
        if (!n.via || !n.end) continue;
        const o = grid.cells.get(`${b.x + n.end.x},${b.y + n.end.y}`);
        if (o?.kind === "tuyau" && o.net === `${b.key}~${n.id}`) o.links.delete(n.end.dir);
      }
    }
    const bounds = { x0: 0, y0: 0, x1: W - 1, y1: H - 1 };
    const edges = edgesAll.filter((e) => !glued.includes(`${e.from}>${e.to}`));
    if (through) return routeTaps(edges, bounds);
    const reserveOut = (e: FactoryEdge, id: string) => {
      const p = byKey.get(e.from)!;
      const out = endOf(p, e.item, "sortie");
      return { c: out ? anchorAbs(p, out) : { x: p.x + p.w, y: p.y + Math.floor(p.h / 2) }, d: out ? OPPOSITE[out.dir] : ("W" as Dir), id };
    };
    for (const e of edges) {
      if (lined(e.item)) continue;
      const c = byKey.get(e.to)!;
      const id = netIdOf(e);
      const inn = endOf(c, e.item, "entrée");
      const a = reserveOut(e, id);
      let n = nets.find((x) => x.id === id);
      if (!n) {
        grid.link(a.c, a.d, id);
        nets.push((n = { id, item: e.item, perMin: 0, from: e.from, to: [] }));
      } else if (e.from !== n.from && !n.more?.includes(e.from)) {
        grid.reserve(a.c, id);
        n.more = [...(n.more ?? []), e.from];
      }
      n.perMin += e.perMin;
      if (n.to.includes(e.to)) continue;
      n.to.push(e.to);
      grid.reserve(inn ? anchorAbs(c, inn) : { x: c.x - 1, y: c.y + Math.floor(c.h / 2) }, id);
    }
    // S27 : la case devant chaque sortie à évacuer est prise d'avance (un tuyau entre modules n'y passe pas).
    for (const ev of input.evac ?? []) {
      const b = byKey.get(ev.from);
      const end = b ? endOf(b, ev.item, "sortie") : null;
      if (!b || !end) continue;
      const a = anchorAbs(b, end);
      if (!grid.cells.has(`${a.x},${a.y}`)) grid.link(a, OPPOSITE[end.dir], evacNet(b.key, ev.item));
    }
    const linked = new Set<string>();
    const k0 = (e: FactoryEdge) => `${e.from}>${e.to}:${e.item}`;
    for (const e of [...edges.filter((q) => early.has(k0(q))), null, ...edges.filter((q) => !early.has(k0(q)))]) {
      if (!e) {
        chainRoutes(bounds);
        continue;
      }
      if (lined(e.item)) continue;
      const p = byKey.get(e.from)!;
      const c = byKey.get(e.to)!;
      const id = netIdOf(e);
      const n = nets.find((x) => x.id === id)!;
      const h = (t: Pt) => (q: Pt) => Math.abs(q.x - t.x) + Math.abs(q.y - t.y);
      const fail = () => failedNow.add(k0(e)) && problems.push(msg("fac.unrouted", { item: name(e.item), from: e.from, to: e.to }));
      const inn = endOf(c, e.item, "entrée");
      const start = inn ? anchorAbs(c, inn) : { x: c.x - 1, y: c.y + Math.floor(c.h / 2) };
      const base = byKey.get(n.from)!;
      if (!linked.has(`${id}>${e.to}`)) {
        linked.add(`${id}>${e.to}`);
        if (!route(grid, id, start, inn ? OPPOSITE[inn.dir] : "E", bounds, h({ x: base.x + base.w, y: base.y + base.h / 2 }))) fail();
      }
      // Fusion : les autres sources rejoignent le même réseau.
      if (e.from !== n.from && !linked.has(`${id}|${e.from}`)) {
        linked.add(`${id}|${e.from}`);
        const a = reserveOut(e, id);
        if (!route(grid, id, a.c, a.d, bounds, h({ x: base.x + base.w, y: base.y + base.h / 2 }))) fail();
      }
    }
  };
  const routeBetween = (): void => {
    if (through) {
      firstEdges = [];
      early = new Set();
      if (input.lines?.length) {
        // Avec des lignes : on essaie plusieurs ordres (ce qui a échoué d'abord) et on garde le meilleur.
        let best: { n: number; first: string[]; early: Set<string> } | null = null;
        for (let k = 0; k < 8; k++) {
          failedNow = new Set();
          routeBetweenOnce();
          if (!best || problems.length < best.n) best = { n: problems.length, first: [...firstEdges], early: new Set(early) };
          if (!problems.length) return;
          const first = [...failedEdges, ...firstEdges.filter((x) => !failedEdges.includes(x))];
          const next = new Set([...failedNow, ...early]);
          if (first.join() === firstEdges.join() && [...next].join() === [...early].join()) break;
          [firstEdges, early] = [first, next];
        }
        [firstEdges, early] = [best!.first, best!.early];
        failedNow = new Set();
        routeBetweenOnce();
        return;
      }
      for (let k = 0; k < 4; k++) {
        routeBetweenOnce();
        if (!failedEdges.length) return;
        // S27 bis : rien de nouveau à tracer d'abord : le tour suivant serait le même (calcul déterministe, seul
        // compte l'ensemble des liaisons tracées d'abord), comme tous les suivants ; on garde celui-ci.
        if (failedEdges.every((x) => firstEdges.includes(x))) return;
        firstEdges = [...failedEdges, ...firstEdges.filter((x) => !failedEdges.includes(x))];
      }
      return;
    }
    early = new Set();
    for (let k = 0; ; k++) {
      failedNow = new Set();
      routeBetweenOnce();
      // Avec des lignes (ou quand le meilleur essai a échoué) : ce qui a échoué est tracé d'abord au tour suivant (4 tours au plus).
      if ((!input.lines?.length && !retry) || !failedNow.size || k >= 3 || [...failedNow].every((x) => early.has(x))) return;
      early = new Set([...early, ...failedNow]);
    }
  };
  let retry = false;
  let M0 = 2; // marge autour des modules ; plus large quand des lignes doivent faire le tour
  /** Retire la marge que rien n'utilise. */
  const crop = () => {
    const used = [...grid.cells].filter(([, o]) => o.kind === "tuyau").map(([k]) => k.split(",").map(Number) as [number, number]);
    const x0 = Math.min(...boxes.map((b) => b.x - 2), ...used.map((c) => c[0]));
    const y0 = Math.min(...boxes.map((b) => b.y - 2), ...used.map((c) => c[1]));
    const x1 = Math.max(...boxes.map((b) => b.x + b.w + 2), ...used.map((c) => c[0] + 1));
    const y1 = Math.max(...boxes.map((b) => b.y + b.h + 2), ...used.map((c) => c[1] + 1));
    [W, H] = [x1 - x0, y1 - y0];
    for (const b of boxes) [b.x, b.y] = [b.x - x0, b.y - y0];
    for (const g of gates) for (const c of [g, g.from, g.to, g.side]) [c.x, c.y] = [c.x - x0, c.y - y0];
    for (const t of touchAt) [t.x, t.y] = [t.x - x0, t.y - y0];
    const moved = [...grid.cells].map(([k, o]) => {
      const [x, y] = k.split(",").map(Number) as [number, number];
      return [`${x - x0},${y - y0}`, o] as const;
    });
    grid.cells.clear();
    for (const [k, o] of moved) grid.cells.set(k as `${number},${number}`, o);
  };
  const margin = () => {
    const M = M0;
    const minX = Math.min(...boxes.map((b) => b.x));
    const minY = Math.min(...boxes.map((b) => b.y));
    for (const b of boxes) [b.x, b.y] = [b.x + M - minX, b.y + M - minY];
    W = Math.max(...boxes.map((b) => b.x + b.w)) + M;
    H = Math.max(...boxes.map((b) => b.y + b.h)) + M;
  };
  const attempt = (CLR: number, wDist: number, bySize: boolean) => {
    glued = place(CLR, wDist, bySize);
    CLRused = CLR;
    margin();
    routeBetween();
    if (M0 > 2) crop();
    const fits = (W <= PLOT.w && H <= PLOT.h) || (H <= PLOT.w && W <= PLOT.h);
    return { area: W * H, long: Math.max(W, H) / Math.max(1, Math.min(W, H)), pipes: [...grid.cells.values()].filter((o) => o.kind === "tuyau").length, fits, problems: problems.length };
  };
  // Parmi les essais entièrement raccordés : le meilleur compromis surface / longueur des tuyaux.
  // Le gagnant est refait pour retrouver ses tuyaux.
  const tries: { area: number; long: number; pipes: number; fits: boolean; problems: number; CLR: number; wDist: number; bySize: boolean }[] = [];
  const settings: [number, number, boolean][] = [];
  for (const CLR of [1, 2, 3]) for (const wDist of [3, 8, 15, 30]) for (const bySize of [false, true]) settings.push([CLR, wDist, bySize]);
  // Avec des lignes : elles font le tour des modules (marge retirée si elle ne sert pas), les écarts larges d'abord ;
  // on s'arrête au premier groupe d'essais entièrement raccordé.
  const lineCount = (input.lines ?? []).reduce((t, l) => t + l.chains.flat().length, 0);
  const wide = lineCount > 0;
  if (wide) {
    settings.length = 0;
    for (const [CLR, wDist, bySize] of [[3, 15, false], [4, 3, true], [3, 3, true], [2, 15, false], [4, 15, false], [4, 8, false], [6, 3, true], [6, 8, false], [6, 15, false], [8, 15, true], [8, 3, true], [8, 8, false]] as [number, number, boolean][]) settings.push([CLR, wDist, bySize]);
    M0 = 2 + Math.min(12, lineCount);
  }
  const share = full ? 0.3 : 0.9;
  for (const [i, [CLR, wDist, bySize]] of settings.entries()) {
    if (i > 0 && late()) break;
    progress((share * i) / settings.length, msg("fac.step.place", { i: i + 1, n: settings.length }));
    tries.push({ ...attempt(CLR, wDist, bySize), CLR, wDist, bySize });
    if (wide && i % 4 === 3 && tries.some((t) => !t.problems)) break;
  }
  // Une case de tuyau compte comme 10 cases de surface : un peu plus de place plutôt que des détours.
  // D'abord ceux qui sont entièrement raccordés, puis ceux qui tiennent sur la parcelle.
  const done = tries.some((t) => !t.problems) ? tries.filter((t) => !t.problems) : tries.filter((t) => t.problems === Math.min(...tries.map((u) => u.problems)));
  const pool = done.some((t) => t.fits) ? done.filter((t) => t.fits) : done;
  // Retour du 2026-11-01 : une usine en longue bande (plus de 6 fois plus longue que large) n'est pas compacte,
  // même à surface égale : sa surface compte un quart de plus par unité de rapport au-delà de 6.
  const note = (t: (typeof tries)[number]) => t.area * (1 + 0.25 * Math.max(0, t.long - 6)) + 10 * t.pipes;
  const bestTry = [...pool].sort((a, b) => note(a) - note(b))[0];
  if (bestTry) attempt(bestTry.CLR, bestTry.wDist, bestTry.bySize);
  /** Écarte les modules d'un cran de `k` cases : un de plus pour chaque module entièrement à gauche (ou au-dessus). */
  const spreadBoxes = (keep: { b: Box; x: number; y: number }[], k: number) => {
    const xs = [...new Set(keep.map((q) => q.x))].sort((p, q) => p - q);
    const ys = [...new Set(keep.map((q) => q.y))].sort((p, q) => p - q);
    for (const q of keep) {
      q.b.x = q.x + k * keep.filter((o) => o.x + o.b.w <= q.x).map((o) => xs.indexOf(o.x)).filter((v, i, l) => l.indexOf(v) === i).length;
      q.b.y = q.y + k * keep.filter((o) => o.y + o.b.h <= q.y).map((o) => ys.indexOf(o.y)).filter((v, i, l) => l.indexOf(v) === i).length;
    }
  };
  // Module par module, il reste des liaisons sans passage : on les trace d'abord, puis on écarte peu à peu les modules.
  if (!full && problems.length && !glued.length) {
    const keep = boxes.map((b) => ({ b, x: b.x, y: b.y }));
    retry = true;
    const at = (k: number) => {
      spreadBoxes(keep, k);
      M0 = 2 + Math.min(4, k);
      margin();
      routeBetween();
    };
    let best = { n: problems.length, k: -1 };
    for (let k = 0; k <= 6 && best.n && !late(); k++) {
      at(k);
      if (problems.length < best.n) best = { n: problems.length, k };
    }
    if (best.k < 0) retry = false;
    if (problems.length !== best.n) at(Math.max(0, best.k));
    crop();
  }

  // ------------------------------------------------------------ recalcul complet du tuyautage
  // Option « recalculé pour l'usine entière » : chaque module simple est refait avec des collecteurs sans bout
  // imposé (du premier au dernier port) ; l'usine y raccorde un seul tuyau par ressource, au meilleur endroit.
  // Les modules repliés gardent leur tuyau principal, sur lequel se fait la prise unique.
  const passagesKept = new Map<string, FactoryPassage>();
  const passLog: string[] = [];
  /**
   * Retire les tuyaux sans issue de la grille (mode recalculé) puis refait les pièces des modules ; rend le nombre
   * de cases retirées. Une liaison compte si elle mène à une pièce de la même ressource, à une machine (port) ou à
   * un emplacement réservé, ou si c'est le raccord d'un collecteur que l'usine ne relie pas (produit final,
   * ressource venue de l'extérieur). Une pièce qui n'a plus qu'une liaison qui compte est un bout : retirée.
   */
  const pruneDeadEnds = (): number => {
    const modNet = (net: string) => {
      const i = net.indexOf("~");
      if (i < 0) return null;
      const b = byKey.get(net.slice(0, i));
      const n = b?.mod?.nets.find((x) => x.id === net.slice(i + 1));
      return b && n ? { b, n } : null;
    };
    const itemOf = (net: string) => nets.find((n) => n.id === net)?.item ?? modNet(net)?.n.item ?? net;
    const layersAt = (k: string) => {
      const o = grid.cells.get(k);
      if (o?.kind !== "tuyau") return [];
      return [{ net: o.net, links: o.links }, ...(o.cross ? [o.cross] : [])];
    };
    const legitEnd = (net: string, nk: string): boolean => {
      if (grid.cells.get(nk)?.kind === "bloc") return true;
      const m = modNet(net);
      return !!m && !edgesAll.some((e) => e.item === m.n.item && (m.n.role === "sortie" ? e.from === m.b.key : e.to === m.b.key));
    };
    const before = [...grid.cells.values()].filter((o) => o.kind === "tuyau").length;
    for (let changed = true; changed; ) {
      changed = false;
      for (const [k, o] of [...grid.cells]) {
        if (o.kind !== "tuyau") continue;
        const [x, y] = k.split(",").map(Number) as [number, number];
        for (const layer of [{ net: o.net, links: o.links }, ...(o.cross ? [o.cross] : [])]) {
          let deg = 0;
          for (const d of [...layer.links]) {
            const nk = `${x + STEP[d].x},${y + STEP[d].y}`;
            const joined = layersAt(nk).some((l) => l.links.has(OPPOSITE[d]) && (l.net === layer.net || itemOf(l.net) === itemOf(layer.net)));
            if (joined || legitEnd(layer.net, nk)) deg++;
            else {
              layer.links.delete(d);
              changed = true;
            }
          }
          if (deg <= 1 && layer.links.size) {
            layer.links.clear();
            changed = true;
          }
        }
        // Couche vide : le croisement devient une pièce simple, ou la case se libère.
        if (o.cross && !o.cross.links.size) delete o.cross;
        if (!o.links.size) {
          if (o.cross) {
            [o.net, o.links] = [o.cross.net, o.cross.links];
            delete o.cross;
          } else grid.cells.delete(k);
        }
      }
    }
    // Pièces des modules : chaque liaison gardée l'est aussi dans la grille (même ressource, même case).
    for (const b of boxes) {
      if (!b.mod || !b.req) continue;
      const item = (id: string) => b.mod!.nets.find((n) => n.id === id)?.item ?? id.replace(/#\d+$/, "");
      const kept = (x: number, y: number, net: string, links: Dir[]) => {
        const l = layersAt(`${b.x + x},${b.y + y}`).find((q) => q.net === `${b.key}~${net}` || itemOf(q.net) === item(net));
        return l ? links.filter((d) => l.links.has(d)) : [];
      };
      const pieces = b.mod.pieces.map((pc) => ({ x: pc.x, y: pc.y, net: pc.net, links: kept(pc.x, pc.y, pc.net, pc.links), ...(pc.crossNet ? { crossNet: pc.crossNet, crossLinks: kept(pc.x, pc.y, pc.crossNet, pc.crossLinks ?? []) } : {}) }));
      if (pieces.every((p, i) => p.links.length === b.mod!.pieces[i]!.links.length && (p.crossLinks?.length ?? 0) === (b.mod!.pieces[i]!.crossLinks?.length ?? 0))) continue;
      b.mod = withPieces(b.mod, pieces, b.req, cat, name);
    }
    return before - [...grid.cells.values()].filter((o) => o.kind === "tuyau").length;
  };
  /**
   * Redressement des tuyaux entre modules (retour de l'utilisateur du 2026-11-01 : « des petits détours inutiles ») :
   * les liaisons sont tracées une par une, une liaison tracée tôt en fait contourner une autre, et ce contournement
   * reste quand la place s'est libérée. Un bout de tuyau simple (sans branche ni croisement, hors pièces des modules)
   * est remplacé par un tuyau droit ou en L entre ses deux extrémités s'il est plus court, ou aussi court avec moins
   * de coudes, sur des cases libres qui ne sont devant aucun port. Les extrémités restent reliées : rien ne se coupe.
   * Rend le nombre de cases gagnées.
   */
  const straighten = (): number => {
    const k = (x: number, y: number) => `${x},${y}`;
    const banned = new Set<string>();
    for (const b of boxes) {
      if (!b.mod) continue;
      for (const pc of b.mod.pieces) banned.add(k(b.x + pc.x, b.y + pc.y));
      for (const q of b.mod.poles) for (let i = 0; i < q.w * q.h; i++) banned.add(k(b.x + q.x + (i % q.w), b.y + q.y + Math.floor(i / q.w)));
      for (const m of b.mod.machines) for (const p of m.ports) banned.add(k(b.x + p.cell.x + STEP[p.facing].x, b.y + p.cell.y + STEP[p.facing].y));
    }
    const pipeOf = (x: number, y: number, net: string) => {
      const o = grid.cells.get(k(x, y));
      return o?.kind === "tuyau" && !o.cross && o.net === net ? o : null;
    };
    const turns = (ds: Dir[]) => ds.reduce((t, d, i) => t + (i && d !== ds[i - 1] ? 1 : 0), 0);
    // Pas de p vers q : tout droit, ou en L (deux ordres).
    const shapes = (p: Pt, q: Pt): Dir[][] => {
      const hx: Dir[] = Array(Math.abs(q.x - p.x)).fill(q.x > p.x ? "E" : "W");
      const vy: Dir[] = Array(Math.abs(q.y - p.y)).fill(q.y > p.y ? "S" : "N");
      if (!hx.length || !vy.length) return [[...hx, ...vy]];
      const out: Dir[][] = [[...hx, ...vy], [...vy, ...hx]];
      // En Z : un décrochement au milieu (deux coudes).
      for (let i = 1; i < hx.length; i++) out.push([...hx.slice(0, i), ...vy, ...hx.slice(i)]);
      for (let i = 1; i < vy.length; i++) out.push([...vy.slice(0, i), ...hx, ...vy.slice(i)]);
      return out;
    };
    let gained = 0;
    for (let changed = true, guard = 0; changed && guard < 20; guard++) {
      changed = false;
      for (const [pk, o] of [...grid.cells]) {
        if (o.kind !== "tuyau" || o.cross || grid.cells.get(pk) !== o) continue;
        const net = o.net;
        const [px, py] = pk.split(",").map(Number) as [number, number];
        for (const d0 of [...o.links]) {
          const walk: string[] = [];
          const ds: Dir[] = [d0];
          let [x, y, dir] = [px + STEP[d0].x, py + STEP[d0].y, d0];
          let done = false;
          while (walk.length < 24 && !done) {
            const c = pipeOf(x, y, net);
            if (!c || c.links.size !== 2 || !c.links.has(OPPOSITE[dir]) || banned.has(k(x, y)) || (x === px && y === py)) break;
            walk.push(k(x, y));
            dir = [...c.links].find((d) => d !== OPPOSITE[dir])!;
            ds.push(dir);
            [x, y] = [x + STEP[dir].x, y + STEP[dir].y];
            const q = pipeOf(x, y, net);
            if (!q || !q.links.has(OPPOSITE[dir]) || (x === px && y === py)) break;
            // Coudes comptés avec le sens d'arrivée en p et de départ de q (quand ce sont des tuyaux simples).
            const pin = o.links.size === 2 ? [OPPOSITE[[...o.links].find((d) => d !== d0)!]] : [];
            const qout = q.links.size === 2 ? [[...q.links].find((d) => d !== OPPOSITE[dir])!] : [];
            const oldT = turns([...pin, ...ds, ...qout]);
            const inWalk = new Set(walk);
            for (const s of shapes({ x: px, y: py }, { x, y })) {
              const len = s.length - 1;
              if (len > walk.length || (len === walk.length && turns([...pin, ...s, ...qout]) >= oldT)) continue;
              if ((s[0] !== d0 && o.links.has(s[0]!)) || (s.at(-1) !== dir && q.links.has(OPPOSITE[s.at(-1)!]))) continue;
              const cells: Pt[] = [];
              let [cx, cy] = [px, py];
              for (const d of s.slice(0, -1)) {
                [cx, cy] = [cx + STEP[d].x, cy + STEP[d].y];
                cells.push({ x: cx, y: cy });
              }
              if (!cells.every((c) => c.x >= 0 && c.y >= 0 && c.x < W && c.y < H && !banned.has(k(c.x, c.y)) && (inWalk.has(k(c.x, c.y)) || !grid.cells.has(k(c.x, c.y))))) continue;
              for (const w of walk) grid.cells.delete(w);
              o.links.delete(d0);
              q.links.delete(OPPOSITE[dir]);
              let prev: Pt = { x: px, y: py };
              for (const d of s) {
                const next = { x: prev.x + STEP[d].x, y: prev.y + STEP[d].y };
                grid.link(prev, d, net);
                grid.link(next, OPPOSITE[d], net);
                prev = next;
              }
              gained += walk.length - len;
              changed = done = true;
              break;
            }
          }
          if (done) break;
        }
      }
    }
    return gained;
  };
  const setVariant = (b: Box, m: ModulePlan) => {
    b.variants = fourTurns(m);
    b.mod = b.variants[b.rot]!;
  };
  if (full) {
    progress(0.32, msg("fac.step.collectors"));
    for (const b of boxes) {
      if (!b.mod || !b.req) continue;
      const base = b.variants[0]!;
      if (base.folds > 1) continue;
      // Les lignes gardent leur bout : il faut sortir de plusieurs collecteurs côte à côte.
      const ends = Object.fromEntries(base.nets.filter((n) => !lined(n.item)).map((n) => [n.item, "milieu" as const]));
      const r = safe(() => redesign(base, { ...b.req!, ends }, b.entry, b.size, cat, name), null);
      if (!r || r.width !== base.width || r.height !== base.height) continue;
      setVariant(b, r);
    }
    // Modules repliés : chaque tuyau principal (où se fera la prise) passe du côté de ses partenaires.
    useCollectors = true;
    const sideTrunks = () => {
      for (const b of boxes) {
        if (!b.mod || !b.req || b.variants[0]!.folds <= 1) continue;
        const base = b.variants[0]!;
        const ends: Record<string, "début" | "fin"> = {};
        for (const n of base.nets) {
          const partners = edgesAll
            .filter((e) => e.item === n.item && (n.role === "entrée" ? e.to === b.key : e.from === b.key))
            .map((e) => collRect(byKey.get(n.role === "entrée" ? e.from : e.to)!, e.item, n.role === "entrée" ? "sortie" : "entrée"));
          if (!partners.length) continue;
          const side = (x: number) => {
            const q1 = turnCell({ x, y: 0 }, base.width, base.height, b.rot);
            const q2 = turnCell({ x, y: base.height - 1 }, base.width, base.height, b.rot);
            const r = { x0: b.x + Math.min(q1.x, q2.x), y0: b.y + Math.min(q1.y, q2.y), x1: b.x + Math.max(q1.x, q2.x), y1: b.y + Math.max(q1.y, q2.y) };
            return partners.reduce((t, p) => t + rectGap(r, p), 0);
          };
          ends[n.item] = side(0) <= side(base.width - 1) ? "début" : "fin";
        }
        const r = safe(() => redesign(base, { ...b.req!, ends }, b.entry, b.size, cat, name), null);
        if (!r || r.width !== base.width || r.height !== base.height) continue;
        setVariant(b, r);
      }
    };
    // Modules simples : parmi leurs dispositions internes de même taille, celle qui rapproche le plus leurs
    // collecteurs de ceux de leurs partenaires (et coûte peu en tuyaux et croisements internes).
    const alts = new Map<string, ModulePlan[]>();
    for (const b of boxes) {
      if (!b.mod || !b.req || b.variants[0]!.folds > 1) continue;
      const ends = Object.fromEntries(b.variants[0]!.nets.filter((n) => !lined(n.item)).map((n) => [n.item, "milieu" as const]));
      alts.set(b.key, [b.variants[0]!, ...safe(() => alternatives(b.variants[0]!, { ...b.req!, ends }, b.entry, b.size, cat, name), [])]);
    }
    const chooseAlts = () => {
      for (const b of boxes) {
        const list = alts.get(b.key);
        if (!list || list.length < 2) continue;
        const score = () =>
          10 *
            edgesAll
              .filter((e) => !e.loop && (e.from === b.key || e.to === b.key))
              .reduce((t, e) => t + rectGap(collRect(byKey.get(e.from)!, e.item, "sortie"), collRect(byKey.get(e.to)!, e.item, "entrée")), 0) +
          b.variants[0]!.pieces.length +
          8 * b.variants[0]!.pieces.filter((pc) => pc.role === "croisement").length;
        let best = { m: b.variants[0]!, s: score() };
        const fits = () => boxes.every((o) => o === b || b.x + b.w + CLRused <= o.x || o.x + o.w + CLRused <= b.x || b.y + b.h + CLRused <= o.y || o.y + o.h + CLRused <= b.y);
        for (const m of list) {
          setVariant(b, m);
          [b.w, b.h] = [b.mod!.width, b.mod!.height];
          if (!fits()) continue;
          const sc = score();
          if (sc < best.s) best = { m, s: sc };
        }
        setVariant(b, best.m);
        [b.w, b.h] = [b.mod!.width, b.mod!.height];
      }
    };
    // Les modules se replacent (position et rotation) en sachant où sont leurs collecteurs.
    for (let k = 0; k < 3; k++) {
      progress(0.36 + 0.04 * k, msg("fac.step.turn"));
      sideTrunks();
      chooseAlts();
      improve(CLRused, []);
    }
    sideTrunks();
    chooseAlts();
    // Recuit dans l'emprise actuelle de l'usine (elle ne grandit pas) : déplacements, rotations et échanges de
    // modules pour rapprocher les collecteurs reliés ; chevauchements permis pendant la recherche mais pénalisés,
    // et seul un placement sans chevauchement est retenu.
    {
      const X0 = Math.min(...boxes.map((b) => b.x));
      const Y0 = Math.min(...boxes.map((b) => b.y));
      // `room` : cases de plus permises dans chaque sens (usine un peu plus grande, tuyaux plus courts).
      const X1 = Math.max(...boxes.map((b) => b.x + b.w)) + room;
      const Y1 = Math.max(...boxes.map((b) => b.y + b.h)) + room;
      let seed = 777;
      const rand = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const C = CLRused;
      const overlap = () => {
        let t = 0;
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]!;
            const b = boxes[j]!;
            const ox = Math.min(a.x + a.w + C, b.x + b.w + C) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.h + C, b.y + b.h + C) - Math.max(a.y, b.y);
            if (ox > 0 && oy > 0) t += ox * oy;
          }
        return t;
      };
      const outside = () => boxes.reduce((t, b) => t + Math.max(0, X0 - b.x) + Math.max(0, Y0 - b.y) + Math.max(0, b.x + b.w - X1) + Math.max(0, b.y + b.h - Y1), 0);
      const dist = () => edgesAll.filter((e) => !e.loop).reduce((t, e) => t + rectGap(collRect(byKey.get(e.from)!, e.item, "sortie"), collRect(byKey.get(e.to)!, e.item, "entrée")), 0);
      const objective = () => 10 * dist() + 60 * overlap() + 400 * outside();
      const snap = () => boxes.map((o) => ({ o, x: o.x, y: o.y, rot: o.rot }));
      const load = (st: ReturnType<typeof snap>) => {
        for (const v of st) {
          setRot(v.o, v.rot);
          [v.o.x, v.o.y] = [v.x, v.y];
        }
      };
      let cur = objective();
      let best = overlap() === 0 && outside() === 0 ? cur : Infinity;
      let bestState = snap();
      const N = 80_000;
      for (let it = 0; it < N; it++) {
        if (it % 4000 === 0) {
          progress(0.48 + (0.27 * it) / N, msg("fac.step.closer"));
          if (late()) break;
        }
        const T = 300 * Math.pow(1 / 300, it / N);
        const b = boxes[Math.floor(rand() * boxes.length)]!;
        const st = snap();
        const r = rand();
        if (r < 0.45) {
          b.x += Math.round((rand() - 0.5) * 20);
          b.y += Math.round((rand() - 0.5) * 20);
        } else if (r < 0.7 && (b.variants.length || b.asm)) {
          const cx = b.x + b.w / 2;
          const cy = b.y + b.h / 2;
          setRot(b, Math.floor(rand() * 4));
          b.x = Math.round(cx - b.w / 2);
          b.y = Math.round(cy - b.h / 2);
        } else {
          const o = boxes[Math.floor(rand() * boxes.length)]!;
          if (o === b) continue;
          [b.x, b.y, o.x, o.y] = [o.x, o.y, b.x, b.y];
        }
        const next = objective();
        if (next <= cur || rand() < Math.exp((cur - next) / T)) {
          cur = next;
          if (cur < best && overlap() === 0 && outside() === 0) {
            best = cur;
            bestState = snap();
          }
        } else load(st);
      }
      load(bestState);
      sideTrunks();
      chooseAlts();
    }
    margin();
    through = true;
    progress(0.76, msg("fac.step.pipes"));
    routeBetween();
    // Double rangée : le collecteur central peut sortir par un passage entre deux machines. À placement égal
    // (l'usine ne grandit pas), chaque passage est essayé, seul ou avec un second passage dans le même module ;
    // il est gardé s'il raccourcit les tuyaux sans ajouter de croisement : c'est le passage qui va vers les
    // voisins. Un passage qui élargit son module n'est permis qu'en option (`widen`), s'il tient encore à sa place.
    const tally = () => {
      const cells = [...grid.cells.values()].filter((o) => o.kind === "tuyau");
      return { ok: !problems.length, pipes: cells.length, cross: cells.filter((o) => o.kind === "tuyau" && o.cross).length };
    };
    let cur = tally();
    type Opt = ReturnType<typeof passageOptions>[number];
    const doubles = boxes.filter((b) => b.mod && b.req && b.variants[0]!.folds <= 1 && b.variants[0]!.template === "double rangée");
    for (const [i, b] of doubles.entries()) {
      if (late()) break;
      progress(0.8 + (0.15 * i) / doubles.length, msg("fac.step.passages", { i: i + 1, n: doubles.length }));
      const req = b.req!;
      const ends = Object.fromEntries(b.variants[0]!.nets.filter((n) => !lined(n.item)).map((n) => [n.item, "milieu" as const]));
      const size = { w: b.variants[0]!.width, h: b.variants[0]!.height };
      const keep = { variants: b.variants, mod: b.mod, w: b.w, h: b.h };
      const label = (os: Opt[], wider: boolean) => msg("fac.passages", { list: { join: os.map((o) => passageText(o.passage, req.count, name(o.item))), by: "point-virgule" }, wider: wider ? msg("fac.wider") : undefined });
      // Essai d'un module avec passage(s) à la place du module actuel : null s'il ne tient pas ou s'il élargit sans l'option.
      const trial = (os: Opt[]) => {
        const p = os.at(-1)!.plan;
        const wider = p.width > size.w || p.height > size.h;
        if (wider && !widen) return null;
        setVariant(b, p);
        [b.w, b.h] = [b.mod!.width, b.mod!.height];
        const fits = b.x + b.w <= W - 3 && b.y + b.h <= H - 3 && boxes.every((q) => q === b || b.x + b.w + CLRused <= q.x || q.x + q.w + CLRused <= b.x || b.y + b.h + CLRused <= q.y || q.y + q.h + CLRused <= b.y);
        if (fits) routeBetween();
        const r = fits ? tally() : null;
        passLog.push(`${b.key} ${JSON.stringify(label(os, wider))} ${p.width}x${p.height} rot${b.rot} ${JSON.stringify(r)} actuel ${JSON.stringify(cur)}`);
        Object.assign(b, keep);
        return r && r.ok ? { os, r, wider } : null;
      };
      // Chaque disposition interne du module (pas plus grande), avec chacun de ses passages (sans doublon).
      const seen = new Set<string>();
      const singles = (alts.get(b.key) ?? [b.variants[0]!])
        .filter((m) => m.width <= size.w && m.height <= size.h)
        .flatMap((m) => safe(() => passageOptions(m, { ...req, ends }, b.entry, b.size, cat, name), []))
        .filter((o) => {
          const k = JSON.stringify([o.item, o.passage, o.plan.config, o.plan.width, o.plan.height, o.plan.pieces.length]);
          return !seen.has(k) && !!seen.add(k);
        });
      const tried = singles.map((o) => trial([o])).filter((t): t is NonNullable<typeof t> => !!t);
      // Les plus prometteurs (moins de tuyaux) avec un second passage, pour une autre ressource.
      for (const t of tried.filter((x) => x.r.pipes < cur.pipes).sort((x, y) => x.r.pipes - y.r.pipes).slice(0, 3)) {
        const first = t.os[0]!;
        for (const o of safe(() => passageOptions(first.plan, { ...req, ends, passages: { [first.item]: first.passage } }, b.entry, b.size, cat, name), []).filter((x) => x.item !== first.item)) {
          const u = trial([first, o]);
          if (u) tried.push(u);
        }
      }
      const best = tried.filter((x) => x.r.pipes < cur.pipes && x.r.cross <= cur.cross).sort((x, y) => x.r.pipes - y.r.pipes || x.r.cross - y.r.cross)[0];
      if (!best) continue;
      setVariant(b, best.os.at(-1)!.plan);
      [b.w, b.h] = [b.mod!.width, b.mod!.height];
      cur = best.r;
      passagesKept.set(b.key, { text: label(best.os, best.wider), choices: best.os.map((o) => ({ item: o.item, passage: o.passage })), wider: best.wider });
    }
    routeBetween();
  }
  // Lignes sans passage : de la place tout autour, puis entre les modules (on écarte ce qui est à droite ou au-dessous).
  if (full && lineCount && problems.length) {
    const keep = boxes.map((b) => ({ b, x: b.x, y: b.y }));
    let best: { n: number; M: number; k: number } = { n: problems.length, M: M0, k: 0 };
    const spread = (M: number, k: number) => {
      spreadBoxes(keep, k);
      M0 = M;
      margin();
      routeBetween();
    };
    for (const [M, k] of [[10, 0], [14, 0], [10, 1], [14, 2]] as [number, number][]) {
      if (late()) break;
      spread(M, k);
      if (problems.length < best.n) best = { n: problems.length, M, k };
      if (!problems.length) break;
    }
    if (problems.length !== best.n) spread(best.M, best.k);
    crop();
  }
  // Appendices : une fois la disposition finale choisie, les bouts de tuyau qui ne mènent nulle part (bouts des
  // collecteurs recalculés, raccords d'origine des modules remplacés par la prise unique) sont retirés, pièce par
  // pièce depuis le bout ; un té qui perd une branche devient un tuyau droit ou un coude.
  const straightened = straighten();
  const pruned = full ? pruneDeadEnds() : 0;

  // ------------------------------------------------------------ produits à évacuer (S27)
  // Chaque sous-produit que rien n'utilise part de sa sortie jusqu'au bord de l'usine : le bord choisi par le
  // joueur, sinon le plus proche. Le tuyau est tracé du bord vers la sortie (même chercheur que les liaisons).
  const evacs: FactoryEvac[] = [];
  const OUT: Record<EvacSide, Dir> = { haut: "N", bas: "S", gauche: "W", droite: "E" };
  for (const ev of input.evac ?? []) {
    const b = byKey.get(ev.from);
    const n = b?.mod?.nets.find((x) => x.role === "sortie" && name(x.item) === name(ev.item));
    if (!b?.mod || !n) continue;
    const before = new Set(grid.cells.keys());
    // Où se raccorder : (réseau, case visée). Recalculé : le collecteur du module, sinon le tuyau qui part déjà
    // vers un client (surplus d'un produit en partie consommé, dont le bout de collecteur a été retiré).
    // Module par module : un bout de tuyau devant la sortie du module, posé d'avance pendant les liaisons.
    const options: { id: string; t: Pt }[] = [];
    const cellsOf = (id: string) =>
      [...grid.cells]
        .filter(([, o]) => o.kind === "tuyau" && o.net === id && !o.cross && o.links.size < 4)
        .map(([k]) => {
          const [x, y] = k.split(",").map(Number) as [number, number];
          return { x, y };
        })
        .sort((p, q) => Math.min(p.x, W - 1 - p.x, p.y, H - 1 - p.y) - Math.min(q.x, W - 1 - q.x, q.y, H - 1 - q.y));
    if (through) {
      for (const id of [`${b.key}~${n.id}`, evacNet(b.key, ev.item)]) {
        const own = cellsOf(id);
        if (own.length) options.push({ id, t: own[0]! });
      }
    } else if (n.end) {
      const id = evacNet(b.key, ev.item);
      const a = anchorAbs(b, n.end);
      const o = grid.cells.get(`${a.x},${a.y}`);
      if (!o) grid.link(a, OPPOSITE[n.end.dir], id);
      if (!o || (o.kind === "tuyau" && o.net === id)) options.push({ id, t: a });
    }
    const bounds = { x0: 0, y0: 0, x1: W - 1, y1: H - 1 };
    let done: { id: string; t: Pt; side: EvacSide; at: Pt } | null = null;
    // Liaisons de chaque case du réseau avant le tracé : la case où il se raccorde (bout devant la sortie, case du
    // collecteur) existait déjà ; elle fait partie du tuyau d'évacuation (sinon un trou d'une case au dessin).
    const linksOf = (id: string) => new Map([...grid.cells].flatMap(([k, o]) => (o.kind !== "tuyau" ? [] : o.net === id ? [[k, o.links.size] as const] : o.cross?.net === id ? [[k, o.cross.links.size] as const] : [])));
    let joined: string[] = [];
    for (const { id, t } of options) {
      const was = linksOf(id);
      const dist = { gauche: t.x, droite: W - 1 - t.x, haut: t.y, bas: H - 1 - t.y };
      const side: EvacSide = ev.side ?? (["gauche", "droite", "haut", "bas"] as EvacSide[]).sort((p, q) => dist[p] - dist[q])[0]!;
      const out = OUT[side];
      // Case de départ au bord : en face de la sortie, sinon la plus proche libre le long du bord.
      const edgeCell = (k: number): Pt => (side === "gauche" ? { x: 0, y: k } : side === "droite" ? { x: W - 1, y: k } : side === "haut" ? { x: k, y: 0 } : { x: k, y: H - 1 });
      const along = side === "gauche" || side === "droite" ? t.y : t.x;
      const len = side === "gauche" || side === "droite" ? H : W;
      const starts = Array.from({ length: len }, (_, k) => k).sort((p, q) => Math.abs(p - along) - Math.abs(q - along)).map(edgeCell).filter((p) => !grid.cells.has(`${p.x},${p.y}`));
      const at = starts.slice(0, 12).find((s) => route(grid, id, s, out, bounds, (q) => Math.abs(q.x - t.x) + Math.abs(q.y - t.y)));
      if (at) {
        grid.link(at, out, id); // le tuyau sort de l'usine par ce bord
        done = { id, t, side, at };
        const now = linksOf(id);
        joined = [...was].filter(([k, n]) => (now.get(k) ?? 0) > n).map(([k]) => k);
        break;
      }
    }
    if (!done) problems.push(msg("fac.evacUnrouted", { item: name(ev.item), from: ev.from }));
    const cells = [...joined, ...[...grid.cells.keys()].filter((k) => !before.has(k))];
    const fallback = options[0]?.t ?? { x: b.x, y: b.y };
    evacs.push({ ...ev, id: done?.id ?? options[0]?.id ?? `${b.key}:${ev.item}`, side: done?.side ?? ev.side ?? "droite", at: done?.at ?? fallback, cells, ok: !!done });
  }
  // Un réseau qui demande plus que le tuyau le plus rapide est signalé, jamais caché.
  for (const n of nets) {
    const fluid = input.steps.flatMap((q) => [...(q.req?.inputs ?? []), ...(q.req?.outputs ?? [])]).find((f) => f.item === n.item)?.fluid;
    n.cap ??= Math.max(0, ...cat.pipes.filter((q) => q.kind === (fluid ? "fluide" : "objet")).map((q) => q.flowPerSec));
    if (n.perMin / 60 > n.cap + 1e-6) {
      n.over = true;
      problems.push(msg("fac.overload", { item: name(n.item), from: n.from, r: Math.round(n.perMin / 6) / 10, cap: n.cap }));
    }
  }
  progress(0.95, msg("fac.step.power"));
  const modulePipeCells = boxes.reduce((t, b) => t + (b.mod?.pieces.length ?? 0), 0);
  const asmPipeCells = input.steps.reduce((t, s) => t + (byKey.get(s.key)?.mod ? 0 : (s.reserve?.pipes ?? 0)), 0);
  const moduleCrossings = boxes.reduce((t, b) => t + (b.mod?.pieces.filter((pc) => pc.role === "croisement").length ?? 0), 0);
  const interIds = new Set(nets.map((n) => n.id));
  const isInter = (o: { net: string; cross?: { net: string } }) => interIds.has(o.net) || (!!o.cross && interIds.has(o.cross.net));
  const pipeList = [...grid.cells.values()].filter((o) => o.kind === "tuyau");
  const allPipeCells = pipeList.length + (through ? 0 : modulePipeCells) + asmPipeCells;
  const crossings = pipeList.filter((o) => o.kind === "tuyau" && o.cross && isInter(o)).length;
  const pipeCells = pipeList.filter((o) => o.kind === "tuyau" && isInter(o)).length;
  const netCells: Record<string, number> = {};
  for (const o of pipeList) {
    if (o.kind !== "tuyau") continue;
    netCells[o.net] = (netCells[o.net] ?? 0) + 1;
    if (o.cross && o.cross.net !== o.net) netCells[o.cross.net] = (netCells[o.cross.net] ?? 0) + 1;
  }

  // ------------------------------------------------------------ réseau électrique
  const plugs: FactoryPlug[] = [];
  const plugsByMachine = new Map<string, FactoryPlug[]>(); // `${module}|${machine}` → ses prises
  const occupied = new Set<string>();
  for (const b of boxes) {
    if (!b.mod) {
      for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h; j++) occupied.add(`${b.x + i},${b.y + j}`);
      continue;
    }
    const each = b.power / Math.max(1, b.mod.machines.length);
    for (const m of b.mod.machines) {
      for (const c of m.cells) occupied.add(`${b.x + c.x},${b.y + c.y}`);
      const hv = needsHV(b.machine);
      const ps = m.power.filter((p) => p.direction !== "sortie").map((p) => ({ x: b.x + p.x, y: b.y + p.y, key: b.key, load: each / Math.max(1, m.power.filter((q) => q.direction !== "sortie").length), ...(hv ? { hv } : {}) }));
      plugs.push(...ps);
      plugsByMachine.set(`${b.key}|${m.id}`, ps);
    }
    for (const p of b.mod.pieces) occupied.add(`${b.x + p.x},${b.y + p.y}`);
  }
  for (const [k, o] of grid.cells) if (o.kind === "tuyau") occupied.add(k);
  const feed = { x: 1, y: 1 };
  // Couverture gloutonne d'un ensemble de prises (portée, capacité = somme des nœuds) sur des cases libres ;
  // pour chaque modèle de poteau, puis le moins cher au total. Les prises HV n'ont que des HV Poles, les autres que
  // des poteaux du réseau normal.
  const cover = (list: FactoryPlug[], tag: string): FactoryPole[] => [...coverWith(list.filter((q) => !q.hv), false, tag), ...coverWith(list.filter((q) => q.hv), true, `${tag}h`)];
  const coverWith = (list: FactoryPlug[], hv: boolean, tag: string): FactoryPole[] => {
    if (!list.length) return [];
    let bestSet: { nodes: FactoryPole[]; cost: number } | null = null;
    for (const type of cat.poles.filter((q) => q.hv === hv)) {
      const R = type.rangeCells;
      const cands: Pt[] = [];
      for (let x = 0; x + type.size.w <= W; x += 2)
        for (let y = 0; y + type.size.h <= H; y += 2) {
          let ok = true;
          for (let a = 0; a < type.size.w && ok; a++) for (let c = 0; c < type.size.h && ok; c++) if (occupied.has(`${x + a},${y + c}`)) ok = false;
          if (ok) cands.push({ x: x + type.size.w / 2, y: y + type.size.h / 2 });
        }
      const left = new Set(list.map((_, k) => k));
      const nodes: FactoryPole[] = [];
      while (left.size) {
        let bestC: { c: Pt; take: number[] } | null = null;
        for (const c of cands) {
          const near = [...left].filter((k) => Math.hypot(list[k]!.x - c.x, list[k]!.y - c.y) <= R).sort((a, b) => list[b]!.load - list[a]!.load);
          const take: number[] = [];
          let load = 0;
          for (const k of near) {
            if (load + list[k]!.load > type.capacityMFps) continue;
            load += list[k]!.load;
            take.push(k);
          }
          if (!bestC || take.length > bestC.take.length) bestC = { c, take };
        }
        if (!bestC || !bestC.take.length) break;
        for (const k of bestC.take) left.delete(k);
        const ps = bestC.take.map((k) => list[k]!);
        nodes.push({ ...bestC.c, id: `${tag}${nodes.length}`, type, plugs: ps, load: ps.reduce((t, q) => t + q.load, 0) });
      }
      if (left.size) continue;
      const cost = nodes.length * (type.price ?? 0);
      if (!bestSet || cost < bestSet.cost) bestSet = { nodes, cost };
    }
    return bestSet?.nodes ?? [];
  };
  let poleNodes: FactoryPole[] = [];
  let keptPoles = 0;
  let newPoles = 0;
  if (globalPoles) poleNodes = cover(plugs, "p");
  else {
    // Les poteaux de chaque module ; en mode complet, on garde ceux qu'aucun tuyau ne traverse, et on
    // recouvre seulement les prises des poteaux retirés.
    const uncovered: FactoryPlug[] = [];
    for (const b of boxes) {
      if (!b.mod) continue;
      for (const [i, q] of b.mod.poles.entries()) {
        const type = cat.poles.find((t) => t.id === q.pole);
        const ps = q.covers.flatMap((m) => plugsByMachine.get(`${b.key}|${m}`) ?? []);
        let hit = false;
        for (let a = 0; a < q.w && !hit; a++) for (let c = 0; c < q.h && !hit; c++) if (grid.get({ x: b.x + q.x + a, y: b.y + q.y + c })?.kind === "tuyau") hit = true;
        if (hit || !type) {
          uncovered.push(...ps);
          continue;
        }
        keptPoles++;
        for (let a = 0; a < q.w; a++) for (let c = 0; c < q.h; c++) occupied.add(`${b.x + q.x + a},${b.y + q.y + c}`);
        poleNodes.push({ x: b.x + q.x + q.w / 2, y: b.y + q.y + q.h / 2, id: `${b.key}#${i}`, type, plugs: ps, load: ps.reduce((s, p) => s + p.load, 0), module: b.key });
      }
    }
    if (uncovered.length) {
      const extra = cover(uncovered, "r");
      newPoles = extra.length;
      poleNodes.push(...extra);
    }
  }
  // Arbre orienté depuis l'arrivée, construit au moindre coût : à chaque étape, on ajoute le raccordement qui
  // coûte le moins en tout — relais sur le câble, et renforts des poteaux en amont qui porteront la charge en
  // plus (capacité = somme des nœuds). Raccorder directement à l'arrivée ouvre une nouvelle branche.
  // Deux réseaux : le normal et le HV (HV Poles), reliés à l'arrivée par un HV Transformer par branche HV.
  const typesOf = (hv: boolean) => cat.poles.filter((t) => t.hv === hv);
  const price = (t: Pole) => t.price ?? 0;
  const strongestOf = (hv: boolean) => typesOf(hv).reduce((a, b) => (b.capacityMFps > a.capacityMFps ? b : a), typesOf(hv)[0] ?? cat.poles[0]!);
  const trPrice = cat.transformer?.price ?? 0;
  /** Modèle d'un poteau qui porte `load` : le sien s'il suffit, sinon le moins cher qui suffit (même tension). */
  const typeFor = (own: Pole, load: number) => (own.capacityMFps >= load ? own : (typesOf(own.hv).filter((t) => t.capacityMFps >= load).sort((a, b) => price(a) - price(b))[0] ?? strongestOf(own.hv)));
  /** Relais sur un câble de longueur d qui porte `load` : le modèle le moins cher au total (même tension). */
  const relaysFor = (d: number, load: number, hv = false) => {
    const strongest = strongestOf(hv);
    let best = { n: 0, type: strongest, cost: Infinity };
    for (const t of typesOf(hv).filter((t) => t.capacityMFps >= load)) {
      const n = Math.max(0, Math.ceil(d / t.rangeCells) - 1);
      const cost = n * price(t);
      if (cost < best.cost) best = { n, type: t, cost };
    }
    return best.cost === Infinity ? { n: Math.max(0, Math.ceil(d / strongest.rangeCells) - 1), type: strongest, cost: 0 } : best;
  };
  const own = new Map(poleNodes.map((p) => [p.id, p.type]));
  const parent = new Map<string, string>(); // poteau → son amont ("feed" pour l'arrivée)
  const sub = new Map<string, number>(); // charge portée par chaque poteau (lui et son aval)
  const nodeById = new Map<string, Pt & { id: string }>([["feed", { ...feed, id: "feed" }], ...poleNodes.map((p) => [p.id, p] as [string, FactoryPole])]);
  const poleById = new Map(poleNodes.map((p) => [p.id, p]));
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const isInternal = (a: string, n: FactoryPole) => !!n.module && a.startsWith(`${n.module}#`);
  // Surcoût d'ajouter `extra` de charge à partir de `a` jusqu'à l'arrivée (renforts et relais en amont).
  const upstream = (a: string, extra: number) => {
    let cost = 0;
    for (let u = a; u !== "feed"; u = parent.get(u)!) {
      const t0 = own.get(u)!;
      cost += price(typeFor(t0, sub.get(u)! + extra)) - price(typeFor(t0, sub.get(u)!));
      const pu = parent.get(u)!;
      if (!isInternal(pu, poleById.get(u)!)) {
        const d = dist(nodeById.get(u)!, nodeById.get(pu)!);
        cost += relaysFor(d, sub.get(u)! + extra, t0.hv).cost - relaysFor(d, sub.get(u)!, t0.hv).cost;
      }
    }
    return cost;
  };
  const inTree = ["feed"];
  const todo = new Set(poleNodes.map((p) => p.id));
  while (todo.size) {
    let best: { a: string; n: FactoryPole; cost: number } | null = null;
    for (const id of todo) {
      const n = poleById.get(id)!;
      for (const a of inTree) {
        // Un poteau ne se relie qu'à un poteau de même tension ; un HV Pole peut partir de l'arrivée par un transformateur.
        if (a !== "feed" && own.get(a)!.hv !== n.type.hv) continue;
        const internal = isInternal(a, n);
        const d = dist(n, nodeById.get(a)!);
        // Les poteaux d'une même file de module restent reliés entre eux (déjà à portée).
        const cost = (internal ? -1e6 : relaysFor(d, n.load, n.type.hv).cost + d * 0.5) + (a === "feed" ? (n.type.hv ? trPrice : 0) : upstream(a, n.load));
        if (!best || cost < best.cost) best = { a, n, cost };
      }
    }
    const { a, n } = best!;
    parent.set(n.id, a);
    sub.set(n.id, n.load);
    for (let u = a; u !== "feed"; u = parent.get(u)!) sub.set(u, sub.get(u)! + n.load);
    inTree.push(n.id);
    todo.delete(n.id);
  }
  // Modèles et câbles définitifs.
  const links: FactoryCable[] = [];
  let upgraded = 0;
  for (const p of poleNodes) {
    const t = typeFor(own.get(p.id)!, sub.get(p.id)!);
    if (t.id !== p.type.id) {
      p.type = t;
      upgraded++;
    }
    const a = parent.get(p.id)!;
    const internal = isInternal(a, p);
    const d = dist(p, nodeById.get(a)!);
    const r = internal ? { n: 0, type: p.type } : relaysFor(d, sub.get(p.id)!, p.type.hv);
    const tr = a === "feed" && p.type.hv;
    links.push({ from: nodeById.get(a)!, to: p, d, relays: r.n, relayType: r.type, load: sub.get(p.id)!, lines: Math.max(1, Math.ceil(sub.get(p.id)! / strongestOf(p.type.hv).capacityMFps - 1e-9)), internal, ...(tr ? { transformer: true } : {}) });
  }
  // Retours du 2026-12-13 : croisements rusty, sur demande seulement.
  const rusty = input.options?.rusty
    ? placeRusty(grid.cells, cat, {
        W,
        H,
        blocked: [...boxes.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })), ...gates.map((g) => ({ x: g.x, y: g.y, w: g.w, h: g.h })), ...poleNodes.map((p) => ({ x: Math.floor(p.x - p.type.size.w / 2), y: Math.floor(p.y - p.type.size.h / 2), w: Math.ceil(p.type.size.w) + 1, h: Math.ceil(p.type.size.h) + 1 }))],
        net: (id) => {
          const [k, sub] = id.split("~");
          if (sub !== undefined) {
            const m = byKey.get(k!)?.mod?.nets.find((q) => q.id === sub);
            return m ? { perSec: m.perSec, kind: m.kind } : null;
          }
          const n = nets.find((q) => q.id === id) ?? evacs.find((q) => q.id === id);
          return n ? { perSec: n.perMin / 60, kind: input.steps.some((q) => [...(q.req?.inputs ?? []), ...(q.req?.outputs ?? [])].some((f) => f.item === n.item && f.fluid)) ? "fluide" : "objet" } : null;
        },
      })
    : [];
  // Retours du 2026-12-13 (lot 4) : valve bypass des entrées qu'on ne préremplit pas, sur demande seulement.
  // Usine recalculée : les collecteurs raccordés sont des tuyaux de l'usine ; ils priment sur ceux du module.
  const valveView = (b: Box) => {
    if (!full || !b.mod) return b;
    const at = new Map(b.mod.pieces.map((p) => [`${p.x},${p.y}`, p]));
    for (const [key, o] of grid.cells) {
      if (o.kind !== "tuyau") continue;
      const [x, y] = key.split(",").map(Number) as [number, number];
      if (x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h) continue;
      const links = [...o.links];
      at.set(`${x - b.x},${y - b.y}`, { x: x - b.x, y: y - b.y, net: o.net, links, role: o.cross ? "croisement" : links.length >= 4 ? "croix" : links.length === 3 ? "té" : "droit", pieceId: null, ...(o.cross ? { crossNet: o.cross.net, crossLinks: [...o.cross.links] } : {}) });
    }
    return { ...b, mod: { ...b.mod, pieces: [...at.values()] } };
  };
  const netItem = (id: string) => {
    const [k, sub] = id.split("~");
    if (sub !== undefined) return byKey.get(k!)?.mod?.nets.find((q) => q.id === sub)?.item ?? null;
    return (nets.find((q) => q.id === id) ?? evacs.find((q) => q.id === id))?.item ?? id.split(":").pop()!.replace(/#\d+$/, "");
  };
  const vb = input.valve && input.options?.valves?.length ? placeValves(boxes.map((b) => ({ ...valveView(b), itemOf: netItem })), { id: input.valve.id, entry: input.valve.entry, items: new Set(input.options.valves) }) : null;
  const valves = vb?.valves ?? [];
  progress(1, msg("fac.step.done"));
  return {
    ...(rusty.length ? { rusty } : {}),
    ...(valves.length ? { valves } : {}),
    ...(cut ? { cut: true as const } : {}),
    W,
    H,
    boxes: boxes.map((b) => ({ key: b.key, machine: b.machine, label: b.label, sub: b.sub, x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot, col: b.col, mod: b.mod, power: b.power, ...(b.assembly ? { assembly: true } : {}) })),
    cells: grid.cells,
    nets,
    gates,
    extras: input.extras ?? (input.lines ?? []).filter((l) => l.extra).map((l) => ({ key: l.from, n: l.extra, item: l.item })),
    netCells,
    glued,
    touches: touchAt.map((t) => ({ ...t, x: byKey.get(t.from)!.x + t.x, y: byKey.get(t.from)!.y + t.y })),
    problems,
    evacs,
    poleNodes,
    links,
    feed,
    passagesKept,
    full,
    CLRused,
    stats: {
      pipeCells,
      allPipeCells,
      crossings,
      allCrossings: pipeList.filter((o) => o.kind === "tuyau" && o.cross).length + (through ? 0 : moduleCrossings),
      ...(rusty.length ? { rusty: rusty.length } : {}),
      ...(vb && (valves.length || vb.skipped) ? { valves: { n: valves.length, cost: input.valve!.price === null ? null : valves.length * input.valve!.price, skipped: vb.skipped } } : {}),
      total: boxes.reduce((s, b) => s + b.power, 0),
      relays: links.reduce((s, l) => s + l.relays, 0),
      upgraded,
      overloaded: links.filter((l) => l.lines > 1).length,
      polesCost: poleNodes.reduce((s, p) => s + price(p.type), 0) + links.reduce((s, l) => s + l.relays * price(l.relayType) + (l.transformer ? trPrice : 0), 0),
      // Le HV Transformer d'un module HV est compté une fois par branche HV, dans `polesCost`.
      modulesCost: boxes.reduce((s, b) => s + (b.mod?.cost ?? 0) - (b.mod?.parts.filter((q) => q.id === cat.transformer?.id).reduce((t, q) => t + (q.unitPrice ?? 0) * q.count, 0) ?? 0), 0) + input.steps.reduce((t, s) => t + (byKey.get(s.key)?.mod ? 0 : (s.reserve?.pipesCost ?? 0)), 0) + gates.reduce((t, g) => t + (Object.values(input.gates ?? {}).find((q) => q.id === g.id)?.price ?? 0), 0),
      keptPoles,
      newPoles,
      pruned,
      transformers: links.filter((l) => l.transformer).length,
    },
    debug: { tries: tries.map((t) => `${t.area} ${t.pipes} CLR${t.CLR} w${t.wDist} ${t.bySize}${t.problems ? ` (${t.problems} non tracées)` : ""}`), passages: passLog, taps: [...tapLog, `redressement : ${straightened} cases gagnées`] },
  };
}

/** La parcelle du joueur : l'usine y tient, y tient en tournant d'un quart de tour, ou n'y tient pas. */
export function factoryFits(f: Pick<FactoryPlan, "W" | "H">, plot: { w: number; h: number }): "oui" | "tourné" | "non" {
  if (f.W <= plot.w && f.H <= plot.h) return "oui";
  if (f.H <= plot.w && f.W <= plot.h) return "tourné";
  return "non";
}
