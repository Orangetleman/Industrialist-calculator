// Catalogue des pièces de construction (tuyaux, croisements, poteaux), lu dans logistics.json et
// power.json. Pur, sans DOM. Ce que les wikis ne disent pas est marqué comme hypothèse.

import type { LogisticsFile, PowerFile } from "../extension-types.ts";
import type { Message } from "../message.ts";

export type PipeKind = "objet" | "fluide";
export type PipeTier = 1 | 3;
/** Rôle d'une pièce dans un tracé : droite, coude, embranchement à 3 ou 4 voies, croisement de deux lignes. */
export type PieceRole = "droit" | "coude" | "té" | "croix" | "croisement";

export type Piece = { id: string; name: string; price: number | null; flowPerSec: number | null; /** Côté du socle en cases (logistics.json, 2 studs = 1 case), pour les pièces de plus d'une case. */ cells?: number };
export type PipeSet = { kind: PipeKind; tier: PipeTier; flowPerSec: number; pieces: Record<Exclude<PieceRole, "croisement">, Piece> };

export type Catalog = {
  pipes: PipeSet[];
  /** Croisement d'une case (deux lignes qui se croisent sans se mélanger), par paire de types. */
  crossings: { objet: Piece | null; fluide: Piece | null; mixte: Piece | null };
  /**
   * Croisements rusty (retours du 2026-12-13, sur demande seulement) : socle de 2 × 2 cases (3 × 3 pour fluide +
   * objets), 250 $, 6/s (logistics.json) ; les deux tuyaux s'y croisent sur la case d'indice 1 (ports relevés à la
   * case 2 de chaque côté, ports.json, export du 2026-10-18).
   */
  rusty: { objet: Piece | null; fluide: Piece | null; mixte: Piece | null };
  /** Overflow Gate : sert d'abord sa sortie principale, le surplus part sur les côtés. */
  gates: { objet: Piece | null; fluide: Piece | null };
  /**
   * Item Valve Control (retours du 2026-12-13, lot 4) : envoie un pourcentage réglé du flux sur ses côtés (« bypass »),
   * le reste tout droit ; « Bypass flow if it cannot distribute » laisse passer tout droit quand les côtés sont pleins.
   */
  valve?: Piece | null;
  /** Portée en tuiles (unité du wiki) et en cases : relevé en jeu, une tuile = deux cases. */
  poles: { id: string; name: string; /** Poteau HV : relié au réseau normal par un HV Transformer (description du jeu). */ hv: boolean; perNodeMFps: number; nodes: number; /** Capacité du poteau : la somme de ses nœuds (relevé du 2026-10-13 : on compte le poteau comme si tous ses nœuds étaient reliés). */ capacityMFps: number; rangeTiles: number; rangeCells: number; size: { w: number; h: number }; price: number | null }[];
  /** HV Transformer : passe du réseau normal aux poteaux HV (et inversement). */
  transformer: Piece | null;
  /** Hypothèses faites faute de donnée, à confirmer en jeu (affichées avec chaque plan). */
  assumptions: Message[];
};

/** Pièces de chaque jeu de tuyaux (ids du wiki). Seules les pièces d'une case sont utilisées. */
const SETS: { kind: PipeKind; tier: PipeTier; ids: Record<Exclude<PieceRole, "croisement">, string> }[] = [
  { kind: "objet", tier: 1, ids: { droit: "short-pipe", coude: "pipe-turn", té: "pipe-junction", croix: "pipe-section" } },
  { kind: "fluide", tier: 1, ids: { droit: "short-fluid-pipe", coude: "fluid-pipe-turn", té: "fluid-pipe-junction", croix: "fluid-pipe-section" } },
  { kind: "objet", tier: 3, ids: { droit: "short-pipe2", coude: "pipe-turn2", té: "pipe-junction2", croix: "pipe-section2" } },
  { kind: "fluide", tier: 3, ids: { droit: "short-fluid-pipe2", coude: "pipe-fluid-turn2", té: "pipe-fluid-junction2", croix: "pipe-fluid-section2" } },
];

const HV_POLE = "hv-pole";
const HV_TRANSFORMER = "hv-transformer";
/**
 * Machines qui demandent du courant HV (wiki Miraheze) : Air Separation Unit (VID-05 dans data/a-verifier.md) et
 * Mineshaft Drill (« Regular Power cannot be used », VID-08). Le HV vient d'un HV Transformer (ou d'une Modular
 * Turbine) ; seul un HV Pole le transporte.
 */
const HV_MACHINES = new Set(["air-separation-unit", "mineshaft-drill"]);
export const needsHV = (machine: string): boolean => HV_MACHINES.has(machine);

export function buildCatalog(logistics: LogisticsFile, power: PowerFile, poleRangeTiles: Record<string, number> = {}, cellsPerTile = 2): Catalog {
  const byId = new Map(logistics.pipes.map((p) => [p.id, p]));
  const piece = (id: string): Piece | null => {
    const p = byId.get(id);
    return p ? { id, name: p.name, price: p.price ?? null, flowPerSec: p.flowPerSec ?? null, ...(p.sizeStuds && p.sizeStuds.w > 2 ? { cells: p.sizeStuds.w / 2 } : {}) } : null;
  };
  const pipes: PipeSet[] = [];
  for (const s of SETS) {
    const ps = Object.fromEntries(Object.entries(s.ids).map(([role, id]) => [role, piece(id)])) as Record<string, Piece | null>;
    const flow = ps.droit?.flowPerSec;
    if (Object.values(ps).some((x) => !x) || !flow) continue;
    pipes.push({ kind: s.kind, tier: s.tier, flowPerSec: flow, pieces: ps as PipeSet["pieces"] });
  }
  const poles = power.entries
    .filter((e) => e.subcategory === "Transfer Poles" && e.transfer && ["lv-pole", "mv-pole", "small-mv-pole", "advanced-mv-pole", "hmvt", HV_POLE].includes(e.id))
    .map((e) => ({
      id: e.id,
      name: e.name,
      hv: e.id === HV_POLE,
      perNodeMFps: e.transfer!.perNode,
      capacityMFps: e.transfer!.perNode * Math.max(1, e.transfer!.nodes ?? 1),
      nodes: e.transfer!.nodes,
      rangeTiles: poleRangeTiles[e.id] ?? e.rangeTiles?.tiles ?? 0,
      rangeCells: (poleRangeTiles[e.id] ?? e.rangeTiles?.tiles ?? 0) * cellsPerTile,
      size: { w: e.size?.w ?? 1, h: e.size?.l ?? 1 },
      price: e.cost,
    }))
    .filter((p) => p.rangeTiles > 0);
  return {
    pipes,
    crossings: { objet: piece("pipe-intersection"), fluide: piece("fluid-pipe-intersection"), mixte: piece("fluid-pipe-and-item-intersection") },
    rusty: { objet: piece("rusty-pipe-intersection"), fluide: piece("rusty-fluid-pipe-intersection"), mixte: piece("rusty-fluid-pipe-and-item-intersection") },
    gates: { objet: piece("item-overflow-gate"), fluide: piece("overflow-gate") },
    valve: piece("item-valve-control"),
    poles,
    transformer: ((t) => (t ? { id: t.id, name: t.name, price: t.cost ?? null, flowPerSec: null } : null))(power.entries.find((e) => e.id === HV_TRANSFORMER)),
    // Relevés de l'utilisateur (2026-10-13) : Junction = 3 voies, Section = 4 voies ; un croisement de
    // tier III se raccorde aux tuyaux de tier I ; un collecteur répartit les objets entre les machines.
    assumptions: [],
  };
}

/** Jeu de tuyaux le moins cher qui porte ce débit (objets ou litres par seconde), ou null s'il n'y en a pas. */
export function pipeFor(cat: Catalog, kind: PipeKind, perSec: number, tier3Only = false): PipeSet | null {
  const ok = cat.pipes.filter((p) => p.kind === kind && p.flowPerSec >= perSec - 1e-9 && (!tier3Only || p.tier === 3));
  return ok.sort((a, b) => (a.pieces.droit.price ?? Infinity) - (b.pieces.droit.price ?? Infinity) || a.tier - b.tier)[0] ?? null;
}

/**
 * La même pièce en tier I (même type, même rôle), pour une pièce de tier III d'une case dont les ports ne sont pas
 * relevés : sa forme sert à vérifier un plan (S56, supposition notée BAS-12 dans data/a-verifier.md). null sinon.
 */
export function tierOneTwin(id: string): string | null {
  const s = SETS.find((x) => x.tier === 3 && Object.values(x.ids).includes(id));
  if (!s) return null;
  const role = (Object.keys(s.ids) as (keyof typeof s.ids)[]).find((k) => s.ids[k] === id)!;
  return SETS.find((x) => x.tier === 1 && x.kind === s.kind)?.ids[role] ?? null;
}
