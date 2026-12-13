// Valve bypass (retours du 2026-12-13, lot 4, option « Têtes de forage : Valve bypass ») : sur le collecteur d'une
// entrée qu'on ne préremplit pas (têtes de forage), chaque té devient une Item Valve Control. Relevé du 2026-12-13
// (ports.json, interfaces.json) : 1 × 3 cases, le flux entre par un bout et sort tout droit par l'autre, la part
// « bypass » sort par les côtés de la case du milieu ; réglage « Amount to bypass in % » (75 % : 75 objets sur 100 sur
// les côtés, 25 tout droit) et « Bypass flow if it cannot distribute » (ON : côtés pleins, le flux continue tout droit).
// Chaque valve reçoit le pourcentage qui donne à chaque machine la même part dès la première pièce :
// machines servies par ses côtés ÷ machines servies par ses côtés et plus loin. Le plan garde ses tracés ; la valve
// remplace le té et les deux bouts de tuyau droits de part et d'autre. Pur, sans DOM.

import type { PortsEntry } from "../extension-types.ts";
import { add, DIRS, OPPOSITE, place, type Cell, type Dir, type Rot } from "./geometry.ts";
import type { ModulePlan } from "./module.ts";

/** Une valve posée (coordonnées de l'usine) : place, rotation, case du té remplacé, réglage et machines servies. */
export type ValveBypass = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  r: Rot;
  /** Module (clé de l'étape) et réseau du collecteur. */
  box: string;
  net: string;
  item: string;
  /** Case du té remplacé, et les trois cases du socle. */
  at: string;
  cells: string[];
  /** « Amount to bypass in % », arrondi à l'unité. */
  /** « Amount to bypass in % » : la case accepte les décimales (relevé du 2026-12-13), arrondi au centième. */
  pct: number;
  /** Machines servies par les côtés, et par la suite du collecteur. */
  serves: number;
  after: number;
};

export type ValveLook = { id: string; entry: Pick<PortsEntry, "footprint" | "ports">; items: ReadonlySet<string> };
/** `itemOf` : l'objet d'un réseau qui n'est pas dans `mod.nets` (tuyaux de l'usine recalculée posés dans le module). */
type BoxLike = { key: string; x: number; y: number; mod: ModulePlan | null; itemOf?: (net: string) => string | null };

const k = (c: Cell) => `${c.x},${c.y}`;
const AXIS = (l: ReadonlySet<Dir> | undefined, d: Dir) => !!l && l.size === 2 && l.has(d) && l.has(OPPOSITE[d]);

/**
 * Pose les valves des modules. `skipped` : tés de ces collecteurs restés des tés (pas de tuyau droit de part et
 * d'autre, croisement, collecteur à plusieurs arrivées…).
 */
export function placeValves(boxes: readonly BoxLike[], look: ValveLook): { valves: ValveBypass[]; skipped: number; why: string[] } {
  const valves: ValveBypass[] = [];
  let skipped = 0;
  /** Pourquoi chaque té est resté un té (mise au point, tests). */
  const why: string[] = [];
  for (const b of boxes) {
    const m = b.mod;
    if (!m) continue;
    const machineAt = new Set(m.machines.flatMap((q) => q.cells.map(k)));
    // Une sortie bypass sans raccord ne doit faire face à rien qui s'y brancherait : un tuyau ouvert vers elle, ou le
    // port d'une machine qui la touche. Un tuyau qui passe de travers ne s'y raccorde pas.
    const opensTo = (c: Cell, d: Dir) => {
      const o = add(c, d);
      return m.pieces.some((p) => p.x === o.x && p.y === o.y && [...p.links, ...(p.crossLinks ?? [])].includes(OPPOSITE[d])) || m.machines.some((q) => q.ports.some((pt) => pt.cell.x === c.x && pt.cell.y === c.y && pt.facing === OPPOSITE[d]));
    };
    const itemOf = (net: string) => m.nets.find((q) => q.id === net)?.item ?? b.itemOf?.(net) ?? null;
    for (const n of m.nets) {
      if (n.role !== "entrée" || n.kind !== "objet" || !look.items.has(n.item)) continue;
      // Un collecteur par objet : les tuyaux qui le portent, case par case ; un croisement le porte sans pouvoir devenir une valve.
      if (m.nets.find((q) => q.role === "entrée" && q.item === n.item) !== n) continue;
      const links = new Map<string, Set<Dir>>();
      const crossing = new Set<string>();
      for (const p of m.pieces) {
        if (itemOf(p.net) === n.item) links.set(k(p), new Set(p.links));
        else if (p.crossNet && itemOf(p.crossNet) === n.item) links.set(k(p), new Set(p.crossLinks ?? []));
        else continue;
        if (p.crossNet || p.role === "croisement") crossing.add(k(p));
      }
      const linked = (c: Cell, d: Dir) => links.get(k(add(c, d)))?.has(OPPOSITE[d]) ?? false;
      // Arrivée : le seul lien qui ne mène ni à ce réseau ni à une machine.
      const roots: { c: Cell; d: Dir }[] = [];
      for (const key of links.keys()) {
        const [x, y] = key.split(",").map(Number) as [number, number];
        for (const d of links.get(key)!) if (!linked({ x, y }, d) && !machineAt.has(k(add({ x, y }, d)))) roots.push({ c: { x, y }, d });
      }
      const tees = [...links.values()].filter((l) => l.size >= 3).length;
      if (roots.length !== 1) {
        skipped += tees;
        if (tees) why.push(`${b.key} ${n.id} : ${roots.length} arrivées`);
        continue;
      }
      // Machines servies par chaque lien (vers l'aval), en partant de l'arrivée.
      const served = new Map<string, number>(); // `${case}|${dir}` → machines
      const order: { c: Cell; from: Dir }[] = [];
      const seen = new Set<string>();
      const walk = (c: Cell, from: Dir): number => {
        if (seen.has(k(c))) return 0;
        seen.add(k(c));
        order.push({ c, from });
        let t = 0;
        for (const d of links.get(k(c)) ?? []) {
          if (d === from) continue;
          const nx = add(c, d);
          const v = machineAt.has(k(nx)) && !linked(c, d) ? 1 : linked(c, d) ? walk(nx, OPPOSITE[d]) : 0;
          served.set(`${k(c)}|${d}`, v);
          t += v;
        }
        return t;
      };
      const root = roots[0]!;
      walk(root.c, root.d);
      const used = new Set<string>();
      for (const { c, from } of order) {
        const l = links.get(k(c))!;
        if (l.size < 3) continue;
        const ahead = OPPOSITE[from];
        const sides = DIRS.filter((d) => d !== from && d !== ahead && l.has(d));
        const prev = add(c, from);
        const next = add(c, ahead);
        const serves = sides.reduce((t, d) => t + (served.get(`${k(c)}|${d}`) ?? 0), 0);
        const after = l.has(ahead) ? (served.get(`${k(c)}|${ahead}`) ?? 0) : 0;
        const fits =
          l.has(ahead) &&
          serves > 0 &&
          after > 0 &&
          // Deux côtés : la part se partage entre eux, seulement s'ils servent autant de machines.
          (sides.length === 1 || (served.get(`${k(c)}|${sides[0]}`) ?? 0) === (served.get(`${k(c)}|${sides[1]}`) ?? 0)) &&
          linked(c, from) &&
          DIRS.every((d) => d === from || d === ahead || l.has(d) || !opensTo(c, d)) &&
          AXIS(links.get(k(prev)), from) &&
          AXIS(links.get(k(next)), ahead) &&
          ![c, prev, next].some((q) => crossing.has(k(q)) || used.has(k(q)));
        if (!fits) {
          skipped++;
          const bad = [l.has(ahead) || "pas tout droit", serves > 0 || "rien sur les côtés", after > 0 || "rien plus loin", linked(c, from) || "arrivée", DIRS.every((d) => d === from || d === ahead || l.has(d) || !opensTo(c, d)) || "côté libre occupé", AXIS(links.get(k(prev)), from) || "avant pas droit", AXIS(links.get(k(next)), ahead) || "après pas droit", ![c, prev, next].some((q) => crossing.has(k(q))) || "croisement", ![c, prev, next].some((q) => used.has(k(q))) || "valve voisine"].filter((x) => x !== true);
          why.push(`${b.key} ${k(c)} : ${bad.join(", ")}`);
          continue;
        }
        // Rotation : l'entrée de la valve touche la case avant `prev`, sa sortie droite la case après `next`.
        const cells = [prev, c, next].map((q) => ({ x: b.x + q.x, y: b.y + q.y }));
        const x0 = Math.min(...cells.map((q) => q.x));
        const y0 = Math.min(...cells.map((q) => q.y));
        const want = { in: k({ x: b.x + prev.x + (prev.x - c.x), y: b.y + prev.y + (prev.y - c.y) }), out: k({ x: b.x + next.x + (next.x - c.x), y: b.y + next.y + (next.y - c.y) }) };
        const hit = ([0, 1, 2, 3] as Rot[])
          .map((r) => ({ r, p: place("v", look.id, look.entry, x0, y0, r) }))
          .find(({ p }) => {
            const own = new Set(p.cells.map(k));
            if (p.cells.length !== 3 || !cells.every((q) => own.has(k(q)))) return false;
            const at = (dir: "entrée" | "sortie") => p.ports.filter((q) => q.direction === dir).map((q) => k(q.cell));
            return at("entrée").includes(want.in) && at("sortie").includes(want.out) && sides.every((d) => at("sortie").includes(k(add({ x: b.x + c.x, y: b.y + c.y }, d))));
          });
        if (!hit) {
          skipped++;
          why.push(`${b.key} ${k(c)} : pas de rotation`);
          continue;
        }
        for (const q of [c, prev, next]) used.add(k(q));
        valves.push({ id: look.id, x: x0, y: y0, w: hit.p.w, h: hit.p.h, r: hit.r, box: b.key, net: n.id, item: n.item, at: k(cells[1]!), cells: cells.map(k), pct: Math.round((10000 * serves) / (serves + after)) / 100, serves, after });
      }
    }
  }
  return { valves, skipped, why };
}
