// Objets renommés par une mise à jour du jeu : ce que le joueur a enregistré (graphes, réglages, designs) et les
// liens déjà donnés gardent l'ancien identifiant ; il est traduit à la lecture. Le format de partage ne change pas
// (tests/fixtures/liens-v1). À importer avant tout module qui lit le stockage : la reprise se fait au chargement.

import { decodeDesign as decode, type Design } from "../engine/share/index.ts";

/** 1.1 : « Refined Gas » s'appelle « Methane ». */
export const RENAMED_ITEMS: Record<string, string> = { "refined-gas": "methane" };
const OLD = new RegExp(`(?<![\\w-])(?:${Object.keys(RENAMED_ITEMS).join("|")})(?![\\w-])`, "g");

/** Texte JSON avec les identifiants à jour (aussi dans les clés et les « a>b:objet » du graphe). */
export const renameText = (s: string): string => s.replace(OLD, (id) => RENAMED_ITEMS[id]!);

/** Copie à jour, ou l'objet lui-même s'il ne contient aucun ancien identifiant. */
export function renameIds<T>(x: T): T {
  if (typeof x === "string") return renameText(x) as T;
  if (Array.isArray(x)) {
    const y = x.map(renameIds);
    return y.some((v, i) => v !== x[i]) ? (y as T) : x;
  }
  if (!x || typeof x !== "object" || Object.getPrototypeOf(x) !== Object.prototype) return x;
  const es = Object.entries(x), ys = es.map(([k, v]) => [renameText(k), renameIds(v)] as const);
  return ys.some(([k, v], i) => k !== es[i]![0] || v !== es[i]![1]) ? (Object.fromEntries(ys) as T) : x;
}

export const decodeDesign = async (s: string): Promise<Design> => renameIds(await decode(s));

/** Remet à jour les clés du site dans le stockage. */
export function renameStored(store: Storage): void {
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k?.startsWith("ind-calc:")) continue;
    const v = store.getItem(k);
    const w = v && renameText(v);
    if (w && w !== v) store.setItem(k, w);
  }
}
try {
  if (typeof localStorage !== "undefined") renameStored(localStorage);
} catch {
  // stockage indisponible ou plein : rien à reprendre
}
