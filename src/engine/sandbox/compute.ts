// Bac à sable (B1) : ce que donne un montage libre (PLAN-BAC-A-SABLE.md § 5), repris de `compute()` de la maquette.
// 1. raccords face à face ; 2. réseaux de voies (un croisement compte deux voies) ; 3. recettes déduites de ce qui
// arrive ; 4. débits par flot maximal avec la limite de chaque pièce ; 5. électricité, une prise = un flux ;
// 6. bilan et alertes regroupées.

import type { PlacedPort } from "./layout.ts";
import { geo, portKey, facingKey, cellsOf, crossLane, machineLinks, type Layout, type PlacedGeo, type Placed, type Route } from "./layout.ts";
import type { Dir, SbBlock, SbCatalog, SbRecipe } from "./catalog.ts";
import { MaxFlow, type Arc } from "./maxflow.ts";
import { elecRole } from "./wires.ts";
import { voidsOutput } from "../voids.ts";

const BIG = 1e12;

/** `runWithoutPower` : continuer le calcul sans courant (sinon la machine ralentit ou s'arrête). */
export type SandboxSettings = { runWithoutPower: boolean };
export const DEFAULT_SETTINGS: SandboxSettings = { runWithoutPower: true };

/** Ce qui limite une machine, en mots de joueur (traduits par l'écran). */
export type Reason =
  | { k: "choose" }
  | { k: "noRecipe" }
  | { k: "mixed" }
  | { k: "saturated"; item: string }
  | { k: "nothing"; item: string }
  | { k: "notEnough"; item: string }
  | { k: "blocked"; item: string }
  | { k: "saturatedOut"; item: string };

export type Alert =
  | { k: "machine"; id: string; pct: number | null; reason: Reason }
  | { k: "saturated"; item: string; offered: number; cap: number; pipe: string }
  | { k: "mixed"; items: string[] }
  | { k: "missing"; id: string }
  | { k: "overlap"; id: string }
  | { k: "unpowered"; id: string; pct: number; continued: boolean }
  | { k: "weakGrid"; need: number; prod: number }
  | { k: "reversed"; id: string };

/** Un bouton (S57, comme en jeu) : un port objet ou fluide de machine (`port` = son rang), ou une voie de tuyau (`lane`). */
export type FlowBtn = { u: number; port: number } | { u: number; lane: number };
/**
 * Une flèche d'un bouton à l'autre : `t` type du flux, `item` ce qui passe, `f` débit (/s). `dir` : sens connu (par le
 * débit ou par un tuyau droit) ; sinon la flèche est sans sens. `auto` : raccord automatique (sinon réglé par le joueur).
 */
export type FlowArrow = { from: FlowBtn; to: FlowBtn; t: "o" | "f"; item: string | null; f: number; dir: boolean; auto: boolean };

/** `shown` : la recette retenue, « ? » quand plusieurs vont et que le joueur n'a pas choisi, null sinon. */
export type MachineState = { u: number; rec: SbRecipe | null; cand: SbRecipe[]; shown: string | null; f: number; reason: Reason | null };
/** Une voie de tuyau ; `over` : ce que les machines voudraient envoyer dépasse le débit de la pièce. */
export type LaneState = { u: number; lane: number; item: string | null; mixed: boolean; flow: number; offered: number; cap: number; over: boolean };
export type PowerNet = { us: number[]; need: number; got: number; prod: number };

export type SandboxResult = {
  machines: Map<number, MachineState>;
  lanes: LaneState[];
  power: PowerNet[];
  /** Part du courant reçu par chaque machine qui en demande (1 = tout). */
  powerRatio: Map<number, number>;
  stats: {
    /** MF/s consommés (recettes des machines, à leur fraction de marche). */
    energy: number;
    pollution: number;
    price: number;
    pieces: number;
    /** Sorties et entrées du montage, par seconde. */
    outs: Record<string, number>;
    ext: Record<string, number>;
    /** $/s d'après `sellValue` ; les objets sans prix connu sont listés à part. */
    revenue: number;
    unpriced: string[];
    area: [number, number] | null;
  };
  /** Alertes du même type regroupées : `n` = nombre de fois. */
  alerts: { a: Alert; n: number }[];
  /** Les flux d'un bouton à l'autre (S57). */
  arrows: FlowArrow[];
  /** Tuyaux droits posés à l'envers : le flux y est coupé (S57). */
  cuts: number[];
};

/** `side` : arrivée par l'autre voie d'un croisement collé au port (elle n'apporte que ce que la machine peut consommer). */
type Term = { u: number; p: PlacedPort; pi: number; lane: string; side?: boolean };
/** `one` : sens imposé par un tuyau droit (1 : de a vers b, -1 : de b vers a). */
type Conn = { a: string; b: string; one?: 1 | -1 };
type Comp = { lanes: string[]; src: Term[]; snk: Term[]; open: string[]; conns: Conn[]; items: Set<string>; at: number };

/*
 * Calcul incrémental (B4, PLAN-BAC-A-SABLE.md § 5 « Fluidité »). Le montage se découpe en îlots : bâtiments reliés
 * par des ports qui se font face, des câbles, des liaisons, ou qui se chevauchent. Rien ne passe d'un îlot à l'autre,
 * donc chaque îlot se calcule seul, et son résultat est gardé tant qu'il ne change pas (même bâtiments, mêmes
 * réglages, mêmes câbles). Un geste ne recalcule que les îlots qu'il touche. Le bilan et les alertes sont ensuite
 * assemblés dans l'ordre du calcul d'un seul tenant.
 */

/** Ce qu'un îlot donne. `at` : rang, dans l'îlot, du bâtiment visité quand le réseau est né ; `w` : rang du 1er câble du réseau électrique. */
type Part = {
  machines: [number, MachineState][];
  deliv: Map<number, Map<string, number>>;
  comps: { at: number; lanes: LaneState[]; mixed: string[] | null }[];
  ratio: [number, number][];
  nets: { w: number; net: PowerNet }[];
  arrows: FlowArrow[];
  cuts: number[];
};

/** Mémoire du calcul incrémental : à garder d'un geste à l'autre (une par écran). */
export type SandboxCache = { cat: SbCatalog | null; settings: string; geo: Map<string, PlacedGeo | null>; parts: Map<string, Part>; used: Set<string>; hits: number; runs: number };
export const sandboxCache = (): SandboxCache => ({ cat: null, settings: "", geo: new Map(), parts: new Map(), used: new Set(), hits: 0, runs: 0 });

export function computeSandbox(cat: SbCatalog, layout: Layout, settings: SandboxSettings = DEFAULT_SETTINGS, cache: SandboxCache = sandboxCache()): SandboxResult {
  const sk = JSON.stringify(settings);
  if (cache.cat !== cat || cache.settings !== sk) Object.assign(cache, sandboxCache(), { cat, settings: sk });
  if (cache.geo.size > 50_000) cache.geo.clear();
  const used = new Set<string>();
  const parts = islands(cat, layout, cache).map((g) => {
    const sig = JSON.stringify([g.blocks.map((b) => [b.u, b.id, b.x, b.y, b.r, b.choice ?? null, b.pair ?? null, b.open ?? null]), g.wires.map((i) => layout.wires[i]), g.routes]);
    used.add(sig);
    let part = cache.parts.get(sig);
    if (part) cache.hits++;
    else { cache.runs++; part = island(cat, { blocks: g.blocks, wires: g.wires.map((i) => layout.wires[i]!), routes: g.routes }, settings); cache.parts.set(sig, part); }
    return { ...g, part };
  });
  // Les îlots disparus sont oubliés (on garde ceux du geste précédent, pour annuler sans recalcul).
  for (const k of cache.parts.keys()) if (!used.has(k) && !cache.used.has(k)) cache.parts.delete(k);
  cache.used = used;
  return merge(cat, layout, settings, parts);
}

type Island = { blocks: Placed[]; idx: number[]; wires: number[]; routes: Route[] };

/** Découpe en îlots, dans l'ordre du premier bâtiment de chacun ; chaque îlot garde l'ordre de pose. */
function islands(cat: SbCatalog, layout: Layout, cache: SandboxCache): Island[] {
  const n = layout.blocks.length, up = Array.from({ length: n }, (_, i) => i);
  const find = (a: number): number => { while (up[a] !== a) a = up[a] = up[up[a]!]!; return a; };
  const join = (a: number, b: number) => { const ra = find(a), rb = find(b); if (ra !== rb) up[Math.max(ra, rb)] = Math.min(ra, rb); };
  const at = new Map<number, number>(), portAt = new Map<string, number>(), cellAt = new Map<string, number>(), facing: [number, PlacedPort][] = [];
  layout.blocks.forEach((b, i) => {
    at.set(b.u, i);
    const d = cat.blocks.get(b.id);
    if (!d) return;
    for (const [x, y] of cellsOf(d, b)) { const k = `${x},${y}`, o = cellAt.get(k); if (o != null) join(o, i); else cellAt.set(k, i); }
    const gk = `${b.id}|${b.x}|${b.y}|${b.r}`;
    let g = cache.geo.get(gk);
    if (g === undefined) { g = geo(d, b); cache.geo.set(gk, g); }
    if (g) for (const p of g.ports) if (p.cells) { const k = portKey(p.cells, p.dir as Dir), o = portAt.get(k); if (o != null) join(o, i); else portAt.set(k, i); facing.push([i, p]); }
  });
  for (const [i, p] of facing) { const o = portAt.get(facingKey(p)); if (o != null) join(o, i); }
  for (const w of layout.wires) { const a = at.get(w.a), b = at.get(w.b); if (a != null && b != null) join(a, b); }
  const routes = layout.routes ?? [];
  for (const r of routes) { const a = at.get(r.a), b = at.get(r.b); if (a != null && b != null) join(a, b); }
  const out = new Map<number, Island>();
  layout.blocks.forEach((b, i) => { const r = find(i); if (!out.has(r)) out.set(r, { blocks: [], idx: [], wires: [], routes: [] }); out.get(r)!.blocks.push(b); out.get(r)!.idx.push(i); });
  layout.wires.forEach((w, k) => { const a = at.get(w.a); if (a != null && at.has(w.b)) out.get(find(a))!.wires.push(k); });
  for (const r of routes) { const a = at.get(r.a); if (a != null && at.has(r.b)) out.get(find(a))!.routes.push(r); }
  return [...out.values()];
}

/** Un îlot calculé seul. */
function island(cat: SbCatalog, layout: Layout, settings: SandboxSettings): Part {
  let pcap = new Map<number, number>();
  for (let depth = 0; ; depth++) {
    const r = once(cat, layout, settings, pcap);
    if (settings.runWithoutPower || depth >= 4) return r.part;
    // Sans courant, la machine s'arrête si « continuer sans courant » est décoché : on recalcule avec ce plafond.
    let ch = false;
    const next = new Map(pcap), ratio = new Map(r.part.ratio);
    for (const [u, mi] of r.part.machines) {
      if (!r.needU.has(u)) continue;
      const c = Math.min(1, mi.f * ratio.get(u)!);
      if (c < (pcap.get(u) ?? 1) - 1e-6) { next.set(u, c); ch = true; }
    }
    if (!ch) return r.part;
    pcap = next;
  }
}

/** Assemble les îlots : mêmes résultats, et dans le même ordre, que le calcul du montage d'un seul tenant. */
function merge(cat: SbCatalog, layout: Layout, settings: SandboxSettings, parts: (Island & { part: Part })[]): SandboxResult {
  const def = (b: Placed) => cat.blocks.get(b.id) as SbBlock;
  const pos = new Map(layout.blocks.map((b, i) => [b.u, i])), byU = new Map(layout.blocks.map((b) => [b.u, b]));
  const D = (u: number) => def(byU.get(u)!);
  const order = <T>(xs: [number, T][]) => xs.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const MI = new Map(order(parts.flatMap((g) => g.part.machines.map(([u, m]) => [pos.get(u)!, [u, m] as const] as [number, readonly [number, MachineState]]))));
  const comps = order(parts.flatMap((g) => g.part.comps.map((c) => [g.idx[c.at] ?? Infinity, c] as [number, Part["comps"][number]])));
  const lanes = comps.flatMap((c) => c.lanes);
  const ratio = new Map(order(parts.flatMap((g) => g.part.ratio.map(([u, r]) => [pos.get(u)!, [u, r] as const] as [number, readonly [number, number]]))));
  const nets = order(parts.flatMap((g) => g.part.nets.map((x) => [g.wires[x.w]!, x.net] as [number, PowerNet])));
  const deliv = new Map(parts.flatMap((g) => [...g.part.deliv]));
  const arrows = parts.flatMap((g) => g.part.arrows), cuts = parts.flatMap((g) => g.part.cuts);

  // 6. Bilan
  const prod: Record<string, number> = {}, usedI: Record<string, number> = {}, ext: Record<string, number> = {};
  let energy = 0, pollution = 0, price = 0, pieces = 0;
  for (const [u, mi] of MI) {
    const r = mi.rec;
    if (!r) continue;
    energy += (r.e ?? 0) * mi.f;
    pollution += D(u).poll * mi.f;
    for (const [i, q] of Object.entries(r.out)) prod[i] = (prod[i] || 0) + (mi.f * q) / r.s;
    const dv = deliv.get(u);
    for (const [i, q] of Object.entries(r.in)) {
      if (dv?.has(i)) usedI[i] = (usedI[i] || 0) + dv.get(i)!;
      else ext[i] = (ext[i] || 0) + (mi.f * q) / r.s;
    }
  }
  const outs: Record<string, number> = {};
  for (const i in prod) { const v = prod[i]! - (usedI[i] || 0); if (v > 1e-9) outs[i] = v; }
  let revenue = 0;
  const unpriced: string[] = [];
  for (const [i, v] of Object.entries(outs)) { const s = cat.items.get(i)?.sell; if (s == null) unpriced.push(i); else revenue += v * s; }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const seenCell = new Set<string>();
  const alerts: Alert[] = [];
  for (const b of layout.blocks) {
    const d = def(b);
    if (!d) continue;
    price += d.cost ?? 0;
    if (d.pipe) pieces++;
    if (!d.geo) alerts.push({ k: "missing", id: b.id });
    let clash = false;
    for (const [x, y] of cellsOf(d, b)) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      const k = `${x},${y}`;
      if (seenCell.has(k)) clash = true;
      seenCell.add(k);
    }
    if (clash) alerts.push({ k: "overlap", id: b.id });
  }
  for (const u of cuts) alerts.push({ k: "reversed", id: D(u).id });
  for (const [u, mi] of MI) if (mi.reason) alerts.push({ k: "machine", id: D(u).id, pct: mi.rec ? Math.round(mi.f * 100) : null, reason: mi.reason });
  const seenL = new Set<string>();
  for (const L of lanes) if (L.over && !seenL.has(L.item!)) { seenL.add(L.item!); alerts.push({ k: "saturated", item: L.item!, offered: L.offered, cap: L.cap, pipe: D(L.u).id }); }
  for (const c of comps) if (c.mixed) alerts.push({ k: "mixed", items: c.mixed });
  for (const [u, r] of ratio) if (r < 0.999) alerts.push({ k: "unpowered", id: D(u).id, pct: Math.round(r * 100), continued: settings.runWithoutPower });
  for (const n of nets) if (n.prod > 0 && n.need > n.prod + 1e-9) alerts.push({ k: "weakGrid", need: n.need, prod: n.prod });
  const grouped = new Map<string, { a: Alert; n: number }>();
  for (const a of alerts) { const k = JSON.stringify(a), g = grouped.get(k); if (g) g.n++; else grouped.set(k, { a, n: 1 }); }

  return {
    machines: MI,
    lanes,
    power: nets,
    powerRatio: ratio,
    stats: { energy, pollution, price, pieces, outs, ext, revenue, unpriced, area: x1 >= x0 ? [x1 - x0 + 1, y1 - y0 + 1] as [number, number] : null },
    alerts: [...grouped.values()],
    arrows,
    cuts,
  };
}

function once(cat: SbCatalog, layout: Layout, settings: SandboxSettings, pcap: Map<number, number>) {
  const def = (b: Placed) => cat.blocks.get(b.id) as SbBlock;
  const byU = new Map(layout.blocks.map((b) => [b.u, b]));
  const D = (u: number) => def(byU.get(u)!);
  const isFluid = (i: string) => !!cat.items.get(i)?.fluid;
  const G = new Map<number, PlacedGeo>();
  for (const b of layout.blocks) { const d = def(b); const g = d && geo(d, b); if (g) G.set(b.u, g); }
  const portAt = new Map<string, { u: number; p: PlacedPort }>();
  for (const [u, g] of G) for (const p of g.ports) if (p.cells) portAt.set(portKey(p.cells, p.dir as Dir), { u, p });
  const pipeOf = (u: number) => D(u).pipe;
  // Croisement : deux voies ; réglées par le joueur (`pair`) pour un croisement d'un seul type, sinon chaque flux ressort en face.
  const laneOf = (u: number, p: PlacedPort) => {
    const pi = pipeOf(u);
    if (pi?.role !== "croisement") return 0;
    return crossLane(pi.kind === "m" ? 0 : byU.get(u)!.pair, p.dir as Dir);
  };
  const par = new Map<string, string>();
  const find = (a: string): string => { while (par.get(a) !== a) { par.set(a, par.get(par.get(a)!)!); a = par.get(a)!; } return a; };
  // `born` : rang du bâtiment visité quand la voie est née (ordre des réseaux, pour assembler les îlots).
  const rank = new Map(layout.blocks.map((b, i) => [b.u, i])), born = new Map<string, number>();
  let visit = Infinity;
  const node = (u: number, l: number) => { const k = `${u}:${l}`; if (!par.has(k)) { par.set(k, k); born.set(k, visit); } return k; };
  const pid = (u: number, p: PlacedPort) => `${u}|${p.cells![0]}|${p.dir}`;
  const conns: Conn[] = [], terms: Term[] = [], linked = new Set<string>(), open: string[] = [], clash: [number, number][] = [];
  const off = new Set((layout.routes ?? []).filter((r) => r.off).map((r) => `${r.a}|${r.ia}|${r.b}|${r.ib}`));

  // 1. Raccords : face à face, même type ; au moins un tuyau. Un tuyau droit a une entrée et une sortie (S57) : deux
  // entrées ou deux sorties face à face ne se lient pas, le flux est coupé et le tuyau signalé (le dernier posé des deux).
  // Une sortie de tuyau sur un port de sortie de machine y fait entrer sa ressource (BAS-11).
  for (const [u, g] of G) for (const p of g.ports) {
    visit = rank.get(u)!;
    if (!p.cells) continue; // prises électriques et logiques : câbles
    const pa = pipeOf(u);
    if (pa) node(u, laneOf(u, p));
    const q = portAt.get(facingKey(p));
    if (!q || q.u === u || q.p.t !== p.t) continue;
    const pb = pipeOf(q.u);
    if (!pa) continue; // vu depuis le tuyau ; deux machines : `machineLinks`
    const same = (p.d === "e" && q.p.d === "e") || (p.d === "s" && q.p.d === "s");
    if (same && (pb || p.d === "e")) { if (!pb) clash.push([u, u]); else if (u < q.u) clash.push([u, q.u]); continue; }
    linked.add(pid(u, p));
    const a = node(u, laneOf(u, p));
    if (pb) {
      const b = node(q.u, laneOf(q.u, q.p));
      const one = p.d === "s" || q.p.d === "e" ? 1 : p.d === "e" || q.p.d === "s" ? -1 : undefined;
      if (pid(u, p) < pid(q.u, q.p)) conns.push(one ? { a, b, one } : { a, b });
      par.set(find(a), find(b));
    } else if (q.p.d !== "l") {
      const qi = G.get(q.u)!.ports.indexOf(q.p);
      // Sortie du tuyau sur un port de sortie : la ressource entre ; production retirée de ce tuyau par le joueur (BAS-12 b).
      // Sur un port de sortie, la production y part aussi : une entrée amenée ainsi bouche la production (BAS-12 b).
      if (p.d === "s") { terms.push({ u: q.u, p: { ...q.p, d: "e" }, pi: qi, lane: a }); if (q.p.d === "s") terms.push({ u: q.u, p: q.p, pi: qi, lane: a }); }
      else if (!(q.p.d === "s" && off.has(`${q.u}|${qi}|${u}|${laneOf(u, p)}`))) terms.push({ u: q.u, p: q.p, pi: qi, lane: a });
      // Croisement collé à un port (BAS-11) : son autre voie y fait entrer son flux aussi (même par un port de sortie,
      // et même un fluide par un port objet pour un croisement objet × fluide : testé en jeu, BAS-12) ; la production
      // ne part que dans la voie branchée sur le port.
      if (pa.role === "croisement") {
        const other = g.ports.find((o) => o.cells && laneOf(u, o) !== laneOf(u, p));
        if (other) terms.push({ u: q.u, p: { ...q.p, d: "e" }, pi: qi, lane: node(u, laneOf(u, other)), side: true });
      }
    }
  }
  for (const [u, g] of G) if (pipeOf(u)) for (const p of g.ports) if (p.cells && !linked.has(pid(u, p))) open.push(node(u, laneOf(u, p)));
  // Le tuyau à l'envers : celui des deux qui a le plus de contacts à contresens (à égalité, le dernier posé).
  const nClash = new Map<number, number>();
  for (const [a, b] of clash) for (const x of new Set([a, b])) nClash.set(x, (nClash.get(x) || 0) + 1);
  const cut = new Set(clash.map(([a, b]) => (a === b ? a : nClash.get(a)! !== nClash.get(b)! ? (nClash.get(a)! > nClash.get(b)! ? a : b) : rank.get(a)! > rank.get(b)! ? a : b)));
  visit = Infinity;
  // Machines collées : chaque raccord direct est une voie sans pièce (numéro négatif), donc sans limite de débit.
  const mlinks: { r: Route & { auto: boolean }; l: string }[] = [];
  machineLinks(cat, layout).forEach((r, k) => {
    const pa = G.get(r.a)?.ports[r.ia], pb = G.get(r.b)?.ports[r.ib];
    if (!pa || !pb) return;
    const l = node(-(k + 1), 0);
    mlinks.push({ r, l });
    terms.push({ u: r.a, p: pa, pi: r.ia, lane: l }, { u: r.b, p: { ...pb, d: "e" }, pi: r.ib, lane: l });
  });

  // 2. Réseaux
  const comps = new Map<string, Comp>();
  const comp = (l: string) => { const r = find(l); if (!comps.has(r)) comps.set(r, { lanes: [], src: [], snk: [], open: [], conns: [], items: new Set(), at: born.get(l)! }); return comps.get(r)!; };
  for (const l of par.keys()) comp(l).lanes.push(l);
  for (const c of conns) comp(c.a).conns.push(c);
  for (const t of terms) (t.p.d === "s" ? comp(t.lane).src : comp(t.lane).snk).push(t);
  for (const l of open) comp(l).open.push(l);
  const compOf = new Map<Term, Comp>(), inTerms = new Map<number, Term[]>();
  for (const t of terms) { compOf.set(t, comp(t.lane)); if (t.p.d === "e") { if (!inTerms.has(t.u)) inTerms.set(t.u, []); inTerms.get(t.u)!.push(t); } }

  // 3. Recettes déduites de ce qui arrive ; plusieurs possibles → « ? », le choix du joueur est gardé s'il va.
  const MI = new Map<number, MachineState & { fin: number; why: ["in" | "out", string] | null }>();
  for (const [u] of G) { const d = D(u); if (!d.pipe) MI.set(u, { u, rec: null, cand: d.recipes, shown: null, f: 0, fin: 0, reason: null, why: null }); }
  /** L'infobulle nomme-t-elle une ressource du catalogue (fluide ou objet, comme le port) ? Gardé par texte. */
  const named = new Map<string, boolean>();
  const namesSome = (tip: string, fluid: boolean) => {
    const k = `${fluid}|${tip}`;
    if (!named.has(k)) {
      const low = tip.toLowerCase();
      named.set(k, [...cat.items.values()].some((i) => i.fluid === fluid && i.name.length > 2 && low.includes(i.name.toLowerCase())));
    }
    return named.get(k)!;
  };
  const outItem = (u: number, p: PlacedPort): string | null => {
    const mi = MI.get(u);
    if (!mi?.rec) return null;
    const outs = Object.keys(mi.rec.out).filter((i) => isFluid(i) === (p.t === "f"));
    if (!outs.length) return null;
    // Les objets du port (S38), puis l'infobulle relevée (BAS-03), sinon répartition dans l'ordre (à vérifier).
    const byItems = p.items?.length ? outs.filter((i) => p.items!.includes(i)) : [];
    if (byItems.length) return byItems[0]!;
    const byTip = p.tip ? outs.filter((i) => p.tip!.toLowerCase().includes((cat.items.get(i)?.name ?? i).toLowerCase())) : [];
    if (byTip.length) return byTip[0]!;
    // Port de sortie qui ne sert pas au craft : ses objets relevés, ou son infobulle, nomment d'autres ressources et
    // aucun produit de la recette. Il reste libre, rien n'en sort. (Pas le « Used water out » du Boiler : l'eau usée est
    // un produit du craft, elle sort par ce port ; correction de l'utilisateur, S57.)
    // (BAS-12, réponse de l'utilisateur). Une infobulle qui ne nomme rien (« Output ») ne dit rien.
    if (p.items?.length || (p.tip && namesSome(p.tip, p.t === "f"))) return null;
    const ps = G.get(u)!.ports.filter((q) => q.d === "s" && q.t === p.t);
    return outs[ps.indexOf(p) % outs.length]!;
  };
  for (let pass = 0; pass < 8; pass++) {
    for (const c of comps.values()) { c.items = new Set(); for (const s of c.src) { const i = outItem(s.u, s.p); if (i) c.items.add(i); } }
    for (const [u, mi] of MI) {
      const d = D(u), arr = new Set<string>();
      // L'autre voie d'un croisement n'apporte que ce que la recette choisie (sinon l'une des recettes) consomme.
      const chosen = d.recipes.find((r) => r.id === byU.get(u)!.choice);
      for (const t of inTerms.get(u) ?? []) for (const i of compOf.get(t)!.items) if (!t.side || (chosen ? i in chosen.in : d.recipes.some((r) => i in r.in))) arr.add(i);
      mi.cand = arr.size ? d.recipes.filter((r) => [...arr].every((i) => i in r.in)) : d.recipes;
      mi.rec = mi.cand.length === 1 ? mi.cand[0]! : mi.cand.find((r) => r.id === byU.get(u)!.choice) ?? null;
      mi.shown = mi.rec ? mi.rec.id : mi.cand.length > 1 ? "?" : null;
    }
  }

  // 4. Débits : chaque machine tourne à f ≤ 1, recalculé jusqu'à l'équilibre.
  for (const mi of MI.values()) mi.f = mi.fin = mi.rec ? 1 : 0;
  const rate = (u: number, i: string, side: "in" | "out") => { const r = MI.get(u)?.rec; return r?.[side][i] ? r[side][i]! / r.s : 0; };
  const laneId = (l: string) => l.split(":").map(Number) as [number, number];
  const capOf = (l: string) => { const u = laneId(l)[0]; return u < 0 ? BIG : pipeOf(u)?.flow ?? BIG; };
  const cnt = new Map<string, number>(); // ports raccordés par machine et par objet, pour partager le débit
  const inc = (k: string) => cnt.set(k, (cnt.get(k) || 0) + 1);
  for (const c of comps.values()) {
    const item = c.items.size === 1 ? [...c.items][0] : null;
    for (const t of c.src) { const i = outItem(t.u, t.p); if (i) inc(`${t.u}|s|${i}`); }
    if (item) for (const t of c.snk) inc(`${t.u}|e|${item}`);
  }
  let deliv = new Map<string, number>(), sent = new Map<string, number>(), supp = new Map<string, number>();
  /** Le dernier flot de chaque réseau (pour les flèches). */
  const last = new Map<Comp, { srcs: Term[]; snks: Term[]; sa: Arc[]; ta: Arc[]; ca: [Arc | null, Arc | null][] }>();
  const lanes = new Map<string, LaneState>();
  for (let it = 0; it < 40; it++) {
    deliv = new Map(); sent = new Map(); supp = new Map();
    const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) || 0) + v);
    for (const c of comps.values()) {
      const item = c.items.size === 1 ? [...c.items][0] : null, idx = new Map(c.lanes.map((l, i) => [l, i]));
      const srcs = c.src.filter((s) => outItem(s.u, s.p)), snks = c.snk.filter((s) => MI.get(s.u)?.rec);
      // Saturation jugée sur ce que les machines voudraient envoyer (freinées par leurs entrées seulement).
      const sup = (s: Term, want = false) => { const i = outItem(s.u, s.p)!, m = MI.get(s.u)!; return ((want ? m.fin : m.f) * rate(s.u, i, "out")) / (cnt.get(`${s.u}|s|${i}`) || 1); };
      const dem = (s: Term) => (item ? (MI.get(s.u)!.f * rate(s.u, item, "in")) / (cnt.get(`${s.u}|e|${item}`) || 1) : 0);
      const laneState = (l: string, o: Partial<LaneState>): LaneState => { const [u, lane] = laneId(l); return { u, lane, item: null, mixed: false, flow: 0, offered: 0, cap: capOf(l), over: false, ...o }; };
      if (!item) { // vide ou mélangé : rien ne passe
        for (const s of srcs) { const i = outItem(s.u, s.p)!; add(supp, `${s.u}|${i}`, sup(s)); add(sent, `${s.u}|${i}`, c.snk.length || c.items.size > 1 ? 0 : sup(s)); }
        for (const s of snks) if (!s.side) for (const i of Object.keys(MI.get(s.u)!.rec!.in)) if (c.items.size > 1 || !isFluid(i) === (s.p.t === "o")) add(deliv, `${s.u}|${i}`, 0);
        for (const l of c.lanes) lanes.set(l, laneState(l, { mixed: c.items.size > 1 }));
        continue;
      }
      const run = (limited: boolean) => {
        const n = c.lanes.length, F = new MaxFlow(2 * n + 2), S0 = 2 * n, T0 = 2 * n + 1;
        const na = c.lanes.map((l, i) => F.add(2 * i, 2 * i + 1, limited ? capOf(l) : BIG));
        const ca = c.conns.map((k): [Arc | null, Arc | null] => [k.one !== -1 ? F.add(2 * idx.get(k.a)! + 1, 2 * idx.get(k.b)!, BIG) : null, k.one !== 1 ? F.add(2 * idx.get(k.b)! + 1, 2 * idx.get(k.a)!, BIG) : null]);
        const sa = srcs.map((s) => F.add(S0, 2 * idx.get(s.lane)!, outItem(s.u, s.p) === item ? sup(s, !limited) : 0));
        const ta: Arc[] = snks.map((s) => F.add(2 * idx.get(s.lane)! + 1, T0, MI.get(s.u)!.rec!.in[item] ? dem(s) : 0));
        F.run(S0, T0); // les machines d'abord
        for (const l of c.open) F.add(2 * idx.get(l)! + 1, T0, BIG); // puis les bouts ouverts (sorties du montage)
        F.run(S0, T0);
        return { na, sa, ta, ca };
      };
      const A = run(true), U = run(false);
      last.set(c, { srcs, snks, sa: A.sa, ta: A.ta, ca: A.ca });
      c.lanes.forEach((l, i) => lanes.set(l, laneState(l, { item, flow: A.na[i]!.f, offered: U.na[i]!.f, over: U.na[i]!.f > capOf(l) + 1e-9 })));
      // Quand tout ne passe pas, toutes les sources ralentissent d'autant (et non une seule coupée).
      const tot = srcs.reduce((a, s) => a + sup(s), 0), ratio = tot > 1e-12 ? A.sa.reduce((a, x) => a + x.f, 0) / tot : 1;
      for (const s of srcs) { const i = outItem(s.u, s.p)!; add(supp, `${s.u}|${i}`, sup(s)); add(sent, `${s.u}|${i}`, sup(s) * ratio); }
      snks.forEach((s, i) => { if (MI.get(s.u)!.rec!.in[item]) add(deliv, `${s.u}|${item}`, A.ta[i]!.f); });
    }
    let change = 0;
    for (const [u, mi] of MI) {
      if (!mi.rec) continue;
      let inL = 1, inW: string | null = null, outL = 1, outW: string | null = null;
      for (const i of Object.keys(mi.rec.in)) { const k = `${u}|${i}`; if (!deliv.has(k)) continue; const r = deliv.get(k)! / (mi.rec.in[i]! / mi.rec.s); if (r < inL - 1e-9) { inL = r; inW = i; } }
      // Une machine qui détruit son surplus ne ralentit jamais à cause d'une sortie bouchée.
      for (const i of Object.keys(mi.rec.out)) { if (voidsOutput(D(u).id, i)) continue; const k = `${u}|${i}`; if (!(supp.get(k)! > 1e-12)) continue; const r = (mi.f * sent.get(k)!) / supp.get(k)!; if (r < outL - 1e-9) { outL = r; outW = i; } }
      const nf = Math.max(0, Math.min(1, inL, outL, mi.f, pcap.get(u) ?? 1));
      mi.fin = Math.min(mi.fin, inL);
      if (inL < outL - 1e-9) mi.why = ["in", inW!]; else if (outL < inL - 1e-9) mi.why = ["out", outW!]; else if (nf > 0.999) mi.why = null;
      change = Math.max(change, Math.abs(nf - mi.f));
      mi.f = nf;
    }
    if (change < 1e-7) break;
  }

  // Raisons
  const lanesOver = (c: Comp) => c.lanes.some((l) => lanes.get(l)?.over);
  for (const [u, mi] of MI) {
    mi.reason = null;
    if (!mi.rec) { mi.reason = mi.cand.length > 1 ? { k: "choose" } : !mi.cand.length && D(u).recipes.length ? { k: "noRecipe" } : null; continue; }
    if (!mi.why || mi.f > 0.999) continue;
    const [side, i] = mi.why;
    if (side === "in") {
      const c = [...comps.values()].find((c2) => c2.snk.some((t) => t.u === u) && (c2.items.has(i) || c2.items.size !== 1));
      mi.reason = c && c.items.size > 1 ? { k: "mixed" } : c && lanesOver(c) ? { k: "saturated", item: i } : !c?.src.length ? { k: "nothing", item: i } : { k: "notEnough", item: i };
    } else {
      const cs = [...comps.values()].filter((c2) => c2.src.some((t) => t.u === u));
      mi.reason = cs.some(lanesOver) ? { k: "saturatedOut", item: i } : { k: "blocked", item: i };
    }
  }

  // 5. Électricité : générateurs → prises (une prise de poteau transporte au plus son « transfer ») → entrées.
  const pList: { u: number; i: number; p: PlacedPort }[] = [], pIdx = new Map<string, number>();
  for (const [u, g] of G) g.ports.forEach((p, i) => { if (p.dir === "top" && p.t === "p") { pIdx.set(`${u}:${i}`, pList.length); pList.push({ u, i, p }); } });
  const PF = new MaxFlow(2 * pList.length + 2), PS = 2 * pList.length, PT = PS + 1;
  const gens: { k: number; cap: number }[] = [], uses: { u: number; k: number; need: number; arc?: Arc }[] = [];
  pList.forEach(({ u, p }, k) => {
    const d = D(u), mi = MI.get(u), same = (dd: string) => G.get(u)!.ports.filter((q) => q.dir === "top" && q.t === "p" && q.d === dd).length;
    PF.add(2 * k, 2 * k + 1, elecRole(cat, layout, u) === "pole" && d.elec?.cap ? d.elec.cap : BIG);
    if (p.d === "s" && d.elec?.out != null) {
      const o = Array.isArray(d.elec.out) ? Math.max(...d.elec.out) : d.elec.out;
      gens.push({ k, cap: (o * (mi?.rec ? mi.f : 1)) / same("s") });
    }
    if (p.d === "e" && mi?.rec?.e != null && mi.rec.e > 0) uses.push({ u, k, need: (mi.rec.e * mi.f) / same("e") });
  });
  const wired = layout.wires.flatMap((w, j) => {
    const a = pIdx.get(`${w.a}:${w.ia}`), b = pIdx.get(`${w.b}:${w.ib}`);
    return w.t === "p" && a != null && b != null ? [[a, b, j] as [number, number, number]] : [];
  });
  for (const [a, b] of wired) PF.add(2 * a + 1, 2 * b, BIG);
  for (const x of gens) PF.add(PS, 2 * x.k, x.cap);
  for (const x of uses) x.arc = PF.add(2 * x.k + 1, PT, x.need);
  PF.run(PS, PT);
  // Réseaux (prises reliées par des câbles, sans tenir compte du sens).
  const par2 = pList.map((_, k) => k), f2 = (a: number): number => { while (par2[a] !== a) a = par2[a] = par2[par2[a]!]!; return a; };
  for (const [a, b] of wired) par2[f2(a)] = f2(b);
  const nets = new Map<number, { us: Set<number>; need: number; got: number; prod: number; wired: boolean; w: number }>();
  const netOf = (k: number) => { const r = f2(k); if (!nets.has(r)) nets.set(r, { us: new Set(), need: 0, got: 0, prod: 0, wired: false, w: -1 }); return nets.get(r)!; };
  for (const [a, , j] of wired) { const n = netOf(a); if (!n.wired) { n.wired = true; n.w = j; } }
  pList.forEach(({ u }, k) => netOf(k).us.add(u));
  for (const x of gens) netOf(x.k).prod += x.cap;
  const ratio = new Map<number, number>(), needU = new Map<number, number>();
  for (const x of uses) { const n = netOf(x.k); n.need += x.need; n.got += x.arc!.f; needU.set(x.u, (needU.get(x.u) || 0) + x.need); ratio.set(x.u, (ratio.get(x.u) || 0) + x.arc!.f); }
  for (const [u, nd] of needU) ratio.set(u, nd > 1e-9 ? ratio.get(u)! / nd : 1);

  // Flèches d'un bouton à l'autre (S57) : production → voie, voie → voie (sens du débit, sinon celui du tuyau droit),
  // voie → bouton d'entrée qui consomme la ressource (redirection du jeu, ou bouton choisi par le joueur), machine → machine.
  const arrows: FlowArrow[] = [], EPS = 1e-9;
  const laneBtn = (l: string): FlowBtn => { const [u, lane] = laneId(l); return { u, lane }; };
  const laneType = (l: string): "o" | "f" => { const [u, lane] = laneId(l), g = G.get(u); return (g?.ports.find((p) => p.cells && laneOf(u, p) === lane)?.t ?? "o") as "o" | "f"; };
  const chosenIn = new Map((layout.routes ?? []).filter((r) => !r.off && pipeOf(r.a) && !pipeOf(r.b)).map((r) => [`${r.a}:${r.ia}|${r.b}`, r.ib]));
  /** Bouton d'entrée de la machine qui consomme `item` (type `t`), sinon le port du contact. */
  const consumer = (s: Term, item: string | null, t: "o" | "f"): number => {
    const ps = G.get(s.u)!.ports, name = item ? (cat.items.get(item)?.name ?? item).toLowerCase() : null;
    const ins = ps.map((p, i) => ({ p, i })).filter(({ p }) => p.cells && p.d === "e" && p.t === t);
    const named = item ? ins.find(({ p }) => p.items?.includes(item) || (!!p.tip && p.tip.toLowerCase().includes(name!))) : undefined;
    if (named) return named.i;
    if (ps[s.pi]?.d === "e" && ps[s.pi]!.t === t) return s.pi;
    return ins[0]?.i ?? s.pi;
  };
  for (const c of comps.values()) {
    const item = c.items.size === 1 ? [...c.items][0]! : null, L = last.get(c);
    const itemT = (l: string) => (item ? (isFluid(item) ? "f" : "o") : laneType(l));
    c.conns.forEach((k, j) => {
      const [ab, ba] = L?.ca[j] ?? [null, null], f = (ab?.f ?? 0) - (ba?.f ?? 0);
      const fwd = Math.abs(f) > EPS ? f > 0 : k.one !== -1;
      arrows.push({ from: laneBtn(fwd ? k.a : k.b), to: laneBtn(fwd ? k.b : k.a), t: laneType(k.a), item, f: Math.abs(f), dir: Math.abs(f) > EPS || !!k.one, auto: true });
    });
    const flowOf = (s: Term, side: "sa" | "ta") => { const i = L ? L[side === "sa" ? "srcs" : "snks"].indexOf(s) : -1; return i >= 0 ? L![side][i]!.f : 0; };
    for (const s of c.src) {
      if (laneId(s.lane)[0] < 0) continue;
      arrows.push({ from: { u: s.u, port: s.pi }, to: laneBtn(s.lane), t: s.p.t as "o" | "f", item: outItem(s.u, s.p), f: flowOf(s, "sa"), dir: true, auto: true });
    }
    for (const s of c.snk) {
      const [lu, ll] = laneId(s.lane);
      if (lu < 0) continue;
      const t = itemT(s.lane), pick = chosenIn.get(`${lu}:${ll}|${s.u}`);
      arrows.push({ from: laneBtn(s.lane), to: { u: s.u, port: pick ?? consumer(s, item, t) }, t, item, f: flowOf(s, "ta"), dir: true, auto: pick == null });
    }
  }
  for (const { r, l } of mlinks) {
    const L = lanes.get(l), pa = G.get(r.a)!.ports[r.ia]!;
    arrows.push({ from: { u: r.a, port: r.ia }, to: { u: r.b, port: r.ib }, t: pa.t as "o" | "f", item: L?.item ?? null, f: L?.flow ?? 0, dir: true, auto: r.auto });
  }

  // Ce que l'îlot donne ; le bilan (6.) est fait par `merge`, pour tout le montage.
  const machines: [number, MachineState][] = [];
  for (const [u, { fin: _fin, why: _why, ...m }] of MI) machines.push([u, m]);
  const dv = new Map<number, Map<string, number>>();
  for (const [k, v] of deliv) { const j = k.indexOf("|"), u = Number(k.slice(0, j)); if (!dv.has(u)) dv.set(u, new Map()); dv.get(u)!.set(k.slice(j + 1), v); }
  return {
    needU,
    part: {
      machines,
      deliv: dv,
      comps: [...comps.values()].map((c) => ({ at: c.at, lanes: c.lanes.map((l) => lanes.get(l)!).filter((L) => L.u >= 0), mixed: c.items.size > 1 ? [...c.items].sort() : null })).filter((c) => c.lanes.length || c.mixed),
      ratio: [...ratio],
      nets: [...nets.values()].filter((n) => n.wired).map((n) => ({ w: n.w, net: { us: [...n.us], need: n.need, got: n.got, prod: n.prod } })),
      arrows,
      cuts: [...cut],
    } satisfies Part,
  };
}
