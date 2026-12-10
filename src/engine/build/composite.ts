// Machine composée : un ensemble de blocs collés (moteur diesel modulaire) vu comme une seule machine, avec les
// ports relevés de ses blocs. Les modules, l'usine et le bac à sable la traitent alors comme n'importe quelle machine
// (collecteurs, débits, tailles de tuyau, lignes, placement). Pur, sans DOM.

import type { Port, PortsEntry } from "../extension-types.ts";
import type { AsmBlock } from "./assembly.ts";
import { place, rotatedSize, type Dir, type Placed, type Rot } from "./geometry.ts";

/** Un bloc de l'ensemble, dans l'ensemble non tourné. */
export type UnitBlock = { machine: string; x: number; y: number; w: number; h: number; rot: Rot; todo?: true };
export type Composite = {
  /** Identifiant (la recette, ex. « moteur:32cyl-… ») : il tient lieu de machine dans le plan de pose. */
  id: string;
  name: string;
  /** Prix de tous les blocs ; null si l'un est inconnu. */
  cost: number | null;
  entry: PortsEntry;
  blocks: UnitBlock[];
};

const SIDE: Record<Dir, Exclude<Port["side"], "dessus">> = { N: "haut", E: "droite", S: "bas", W: "gauche" };

/** Les blocs d'un exemplaire (coin en 0, 0), avec leurs ports : ceux qui donnent hors de l'ensemble, et les prises. */
export function composite(id: string, name: string, cost: number | null, blocks: AsmBlock[], entries: Record<string, PortsEntry>): Composite {
  const w = Math.max(...blocks.map((b) => b.x + b.w));
  const h = Math.max(...blocks.map((b) => b.y + b.h));
  const ports: Port[] = [];
  let source: PortsEntry["source"] | null = null;
  for (const b of blocks) {
    const e = entries[b.machine];
    if (!e?.footprint) continue;
    const pl = place(b.id, b.machine, e, b.x, b.y, b.rot);
    for (const p of pl.ports) {
      const { x, y } = p.cell;
      // Un port qui donne sur l'intérieur de l'ensemble ne peut recevoir de tuyau.
      if (x >= 0 && x < w && y >= 0 && y < h) continue;
      source ??= e.source;
      ports.push({ ...e.ports[p.index]!, side: SIDE[p.facing], cell: (p.facing === "N" || p.facing === "S" ? x : y) + 1, twin: b.machine });
    }
    for (const p of pl.power) ports.push({ ...e.ports[p.index]!, side: "dessus", cell: [p.x + 0.5, p.y + 0.5] });
  }
  return {
    id,
    name,
    cost,
    entry: { footprint: { w, h }, ports, source: source ?? ("jeu" as unknown as PortsEntry["source"]) },
    blocks: blocks.map((b) => ({ machine: b.machine, x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot, ...(b.todo ? { todo: true as const } : {}) })),
  };
}

/** Les blocs d'un exemplaire posé (dans les coordonnées de `m`), tournés avec lui. */
export function unitBlocks(m: Pick<Placed, "x" | "y" | "w" | "h" | "rot">, blocks: readonly UnitBlock[]): UnitBlock[] {
  return blocks.map((b) => {
    let { w: W, h: H } = rotatedSize(m.w, m.h, m.rot); // taille non tournée
    let q = { x: b.x, y: b.y, w: b.w, h: b.h };
    for (let r = 0; r < m.rot; r++) {
      q = { x: H - q.y - q.h, y: q.x, w: q.h, h: q.w };
      [W, H] = [H, W];
    }
    return { ...b, ...q, x: m.x + q.x, y: m.y + q.y, rot: ((b.rot + m.rot) % 4) as Rot };
  });
}

type StepLike = { key: string; machine: string; parts?: unknown };
/** Le plan où chaque étape composée devient une étape d'une machine ordinaire. */
export function asUnits<S extends StepLike, P extends { steps: S[] }>(plan: P, of: ((key: string) => Composite | null) | undefined): { plan: P; units: Map<string, Composite> } {
  const units = new Map<string, Composite>();
  if (!of) return { plan, units };
  const steps = plan.steps.map((s) => {
    const c = s.parts ? of(s.key) : null;
    if (!c) return s;
    units.set(c.id, c);
    return { ...s, machine: c.id, parts: undefined };
  });
  return { plan: { ...plan, steps }, units };
}
