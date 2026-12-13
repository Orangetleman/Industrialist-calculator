// Croisements rusty (retours du 2026-12-13, option « Rusty 2×2 » du bloc Construction, jamais par défaut) :
// après le tracé, un croisement d'une case devient une Rusty Pipe Intersection quand les deux tuyaux passent au
// plus son débit (6/s, logistics.json) et que son socle tient sur place : les cases de ses bras sont des tuyaux
// droits des deux liaisons, ses coins sont libres. Le plan garde sa taille et ses tracés. Pur, sans DOM.

import type { Dir } from "./geometry.ts";
import type { Catalog, Piece, PipeKind } from "./catalog.ts";
import type { Occupant } from "./route.ts";

/** Une Rusty posée : coin haut-gauche, côté du socle, rotation (quarts de tour, sens horaire), case du croisement. */
export type RustyCrossing = { id: string; x: number; y: number; size: number; r: number; at: string; cells: string[]; nets: [string, string] };

type Rect = { x: number; y: number; w: number; h: number };
export type RustyLook = {
  /** Débit (par seconde) et type de la liaison, ou null s'ils ne sont pas connus. */
  net: (id: string) => { perSec: number; kind: PipeKind } | null;
  /** Rectangles occupés hors des tuyaux : modules, Overflow Gates, poteaux. */
  blocked: Rect[];
  W: number;
  H: number;
};

const AXIS_H = (l: ReadonlySet<Dir>) => l.size === 2 && l.has("E") && l.has("W");
const AXIS_V = (l: ReadonlySet<Dir>) => l.size === 2 && l.has("N") && l.has("S");

/**
 * Case du croisement dans le socle selon la rotation (formule de `geo` du bac à sable : (x, y) → (H − 1 − y, x)) ;
 * le croisement est à (1, 1) sans rotation.
 */
function crossAt(size: number, r: number): [number, number] {
  let [x, y] = [1, 1];
  for (let i = 0; i < r; i++) [x, y] = [size - 1 - y, x];
  return [x, y];
}

export function placeRusty(cells: ReadonlyMap<string, Occupant>, cat: Catalog, look: RustyLook): RustyCrossing[] {
  const out: RustyCrossing[] = [];
  const used = new Set<string>();
  const inRect = (x: number, y: number) => look.blocked.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  const keys = [...cells.keys()].sort((a, b) => {
    const [ax, ay] = a.split(",").map(Number) as [number, number];
    const [bx, by] = b.split(",").map(Number) as [number, number];
    return ay - by || ax - bx;
  });
  for (const k of keys) {
    const o = cells.get(k);
    if (!o || o.kind !== "tuyau" || !o.cross || used.has(k)) continue;
    const a = look.net(o.net), b = look.net(o.cross.net);
    if (!a || !b) continue;
    const piece: Piece | null = a.kind !== b.kind ? cat.rusty.mixte : a.kind === "fluide" ? cat.rusty.fluide : cat.rusty.objet;
    if (!piece?.flowPerSec || a.perSec > piece.flowPerSec + 1e-9 || b.perSec > piece.flowPerSec + 1e-9) continue;
    const size = piece.cells ?? 1;
    if (size < 2) continue;
    const [cx, cy] = k.split(",").map(Number) as [number, number];
    const hNet = AXIS_H(o.links) ? o.net : o.cross.net;
    const vNet = hNet === o.net ? o.cross.net : o.net;
    // Fluide + objets : le fluide passe nord-sud sans rotation (ports relevés), est-ouest en un quart de tour.
    const rots = a.kind !== b.kind ? [(a.kind === "fluide") === (vNet === o.net) ? 0 : 1] : [0, 1, 2, 3];
    for (const r of rots) {
      const [ix, iy] = crossAt(size, r);
      const x0 = cx - ix, y0 = cy - iy;
      if (x0 < 0 || y0 < 0 || x0 + size > look.W || y0 + size > look.H) continue;
      const covered: string[] = [];
      let ok = true;
      for (let dy = 0; dy < size && ok; dy++)
        for (let dx = 0; dx < size && ok; dx++) {
          const x = x0 + dx, y = y0 + dy, q = `${x},${y}`;
          if (q === k) continue;
          if (used.has(q)) ok = false;
          else if (y === cy) {
            const c = cells.get(q);
            ok = c?.kind === "tuyau" && !c.cross && c.net === hNet && AXIS_H(c.links);
            covered.push(q);
          } else if (x === cx) {
            const c = cells.get(q);
            ok = c?.kind === "tuyau" && !c.cross && c.net === vNet && AXIS_V(c.links);
            covered.push(q);
          } else ok = !cells.has(q) && !inRect(x, y);
        }
      if (!ok) continue;
      const all: string[] = [];
      for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) all.push(`${x0 + dx},${y0 + dy}`);
      for (const q of all) used.add(q);
      out.push({ id: piece.id, x: x0, y: y0, size, r, at: k, cells: [k, ...covered], nets: [o.net, o.cross.net] });
      break;
    }
  }
  return out;
}
