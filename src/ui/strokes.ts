// Traits des dessins de l'usine, regroupés. Un plan compte des dizaines de milliers de demi-cases de tuyau : un
// élément SVG par demi-case faisait 61 000 éléments pour une grosse usine, et le téléphone tombait à 4 images par
// seconde (retour des joueurs, 2026-12-17). Ici, les traits d'une même couleur font un seul chemin, et les
// demi-cases qui se suivent un seul segment. Fonctions pures (chaînes), même dessin qu'avant.

const n = (v: number): string => String(Math.round(v * 100) / 100);

/** Traits horizontaux et verticaux : ceux qui se touchent bout à bout sont fondus en un seul. */
export class Runs {
  private readonly rows = new Map<number, [number, number][]>();
  private readonly cols = new Map<number, [number, number][]>();

  add(x1: number, y1: number, x2: number, y2: number): void {
    const [lines, at, a, b] = y1 === y2 ? [this.rows, y1, x1, x2] : [this.cols, x1, y1, y2];
    const list = lines.get(at);
    const run: [number, number] = [Math.min(a, b), Math.max(a, b)];
    if (list) list.push(run);
    else lines.set(at, [run]);
  }

  /** Attribut `d` du chemin ; vide sans trait. */
  d(): string {
    let d = "";
    for (const [y, list] of this.rows) for (const [a, b] of merge(list)) d += `M${n(a)} ${n(y)}H${n(b)}`;
    for (const [x, list] of this.cols) for (const [a, b] of merge(list)) d += `M${n(x)} ${n(a)}V${n(b)}`;
    return d;
  }
}

function merge(list: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of [...list].sort((p, q) => p[0] - q[0])) {
    const last = out.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Des traits rangés par clé (couleur, épaisseur…), dans l'ordre d'arrivée des clés. */
export class RunGroups {
  private readonly groups = new Map<string, Runs>();

  add(key: string, x1: number, y1: number, x2: number, y2: number): void {
    let g = this.groups.get(key);
    if (!g) this.groups.set(key, (g = new Runs()));
    g.add(x1, y1, x2, y2);
  }

  get(key: string): string {
    return this.groups.get(key)?.d() ?? "";
  }

  /** Un élément par clé, écrit par `draw`. */
  map(draw: (key: string, d: string) => string): string {
    return [...this.groups].map(([k, g]) => draw(k, g.d())).join("");
  }
}

/** Côté d'un carreau de flèches, en unités du dessin. */
const TILE = 480;

/**
 * Flèches d'une même couleur : les traits en un chemin, les pointes en un autre. La pointe a la forme et la taille
 * des anciens marqueurs (8 × 8, posés en 7,4, quatre fois l'épaisseur du trait) : un marqueur par flèche se
 * redessine un par un, un chemin plein d'un seul coup. Un chemin par carreau : de près, les carreaux hors de
 * l'écran ne sont pas peints.
 */
export class Arrows {
  private readonly tiles = new Map<string, { shafts: string; heads: string }>();
  private readonly unit: number;

  constructor(strokeWidth: number) {
    this.unit = strokeWidth / 2;
  }

  add(x1: number, y1: number, x2: number, y2: number): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (!len) return;
    const u = (this.unit * (x2 - x1)) / len;
    const v = (this.unit * (y2 - y1)) / len;
    const key = `${Math.floor(x1 / TILE)},${Math.floor(y1 / TILE)}`;
    let g = this.tiles.get(key);
    if (!g) this.tiles.set(key, (g = { shafts: "", heads: "" }));
    g.shafts += `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`;
    g.heads += `M${n(x2 + u)} ${n(y2 + v)}L${n(x2 - 7 * u + 4 * v)} ${n(y2 - 7 * v - 4 * u)}L${n(x2 - 7 * u - 4 * v)} ${n(y2 - 7 * v + 4 * u)}z`;
  }

  svg(fill: string): string {
    return [...this.tiles.values()].map((g) => `<path fill="none" d="${g.shafts}"/><path fill="${fill}" stroke="none" d="${g.heads}"/>`).join("");
  }
}

/** Carré aux coins arrondis, centré, à mettre dans un chemin. */
export function roundSquare(cx: number, cy: number, size: number, r: number): string {
  const s = n(size - 2 * r);
  const a = `a${n(r)} ${n(r)} 0 0 1 `;
  return `M${n(cx - size / 2 + r)} ${n(cy - size / 2)}h${s}${a}${n(r)} ${n(r)}v${s}${a}${n(-r)} ${n(r)}h-${s}${a}${n(-r)} ${n(-r)}v-${s}${a}${n(r)} ${n(-r)}z`;
}

/** Disque, à mettre dans un chemin. */
export const disc = (cx: number, cy: number, r: number): string => `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
