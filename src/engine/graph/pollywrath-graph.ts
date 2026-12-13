// Import d'un graphe d'Industrialist Calculator (Pollywrath, MIT) dans l'éditeur (lot G5) : leur fichier
// « <Nom>_save.json » devient notre document, nœud pour nœud (recette, nombre de machines, position) et
// arête pour arête, avec leur cible. La table data/pollywrath-map.json donne nos recettes ; une recette
// sans équivalent chez nous est signalée et son nœud laissé de côté, jamais remplacée par une autre.
// Leurs arêtes désignent les prises par leur rang dans la liste des sorties / entrées de la recette (même
// règle que l'export, voir data/a-verifier.md, GRA-01). Leurs recettes spéciales (Chemical Plant, Mineshaft
// Drill, Tree Farm…, pollywrath-special.ts) deviennent nos variantes réglées ; leurs prises ne suivent pas notre
// ordre : le lien se résout alors par produit (le seul produit commun aux deux nœuds). Une arête sans produit
// commun, ou avec plusieurs sans que le rang tranche, est écartée et comptée.

import type { GameData } from "../data.ts";
import { edgeId, type Graph, type GraphEdge, type GraphGroup, type GraphNode, type NodeId } from "./model.ts";
import { mainOutput, recipePorts, type GraphWorld } from "./ports.ts";
import type { PollywrathMapFile } from "./pollywrath-export.ts";
import { importSpecial, withVariants } from "./pollywrath-special.ts";
import type { MineshaftFile } from "../mineshaft.ts";
import type { FarmRates } from "../modular-calc.ts";

export type PollywrathGraph = {
  graph: Graph;
  name: string;
  /** Leurs recettes sans équivalent chez nous : leur identifiant → libellé (table), nombre de nœuds. */
  unknown: { id: string; label: string; nodes: number }[];
  /** Arêtes écartées : un bout sur un nœud laissé de côté, ou des produits qui ne correspondent pas. */
  droppedEdges: number;
  /** Leur graphe avait une cible, mais sur un nœud laissé de côté. */
  targetLost: boolean;
  /** Réglages de nœuds qu'on ne sait pas reproduire : libellé de leur recette, réglages perdus. */
  lostSettings: { label: string; settings: string[] }[];
  /** Données avec les variantes réglées du graphe (à garder pour l'afficher et le calculer). */
  data: GameData;
};

type TheirNode = { id?: unknown; type?: unknown; recipeId?: unknown; machineCount?: unknown; position?: { x?: unknown; y?: unknown }; isTarget?: unknown; groupId?: unknown; label?: unknown; collapsed?: unknown; settings?: unknown };
type TheirEdge = { source?: unknown; sourceIndex?: unknown; target?: unknown; targetIndex?: unknown };

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/** Rend null si le fichier n'est pas un graphe de leur format (pas de liste de nœuds). */
export function pollywrathToGraph(raw: unknown, base: GameData, map: PollywrathMapFile, opts: { world?: GraphWorld; fileName?: string; mineshaft?: MineshaftFile | null; farm?: FarmRates | null } = {}): PollywrathGraph | null {
  const world = opts.world ?? {};
  const r = (raw && typeof raw === "object" ? raw : {}) as { name?: unknown; data?: { nodes?: unknown; edges?: unknown }; nodes?: unknown; edges?: unknown };
  const list = Array.isArray(r.data?.nodes) ? r.data!.nodes : Array.isArray(r.nodes) ? r.nodes : null;
  if (!list) return null;
  const edgesIn = (Array.isArray(r.data?.edges) ? r.data!.edges : Array.isArray(r.edges) ? r.edges : []) as TheirEdge[];
  const nodes: GraphNode[] = [];
  const ours = new Map<string, NodeId>(); // leur identifiant de nœud → le nôtre
  const unknown = new Map<string, { id: string; label: string; nodes: number }>();
  let target: Graph["target"] = null;
  let targetLost = false;
  let rate: number | null = null;
  const theirGroupOf = new Map<NodeId, string>(); // notre nœud → leur groupe
  const special = new Set<NodeId>(); // nœuds venus d'une recette spéciale : liens par produit
  const lostSettings: PollywrathGraph["lostSettings"] = [];
  // Recettes spéciales d'abord : leurs variantes entrent dans les données avant de poser les nœuds.
  const theirs = (list as TheirNode[]).filter((n) => n && typeof n === "object" && (n.type === undefined || n.type === "recipe") && typeof n.recipeId === "string");
  const settingsOf = (n: TheirNode) => (n.settings && typeof n.settings === "object" ? (n.settings as Record<string, unknown>) : {});
  const specialOf = new Map(theirs.map((n) => [n, map.recipes[n.recipeId as string] ? null : importSpecial(n.recipeId as string, settingsOf(n), base, { mineshaft: opts.mineshaft, farm: opts.farm })]));
  const data = withVariants(base, [...specialOf.values()].flatMap((x) => (x ? [x.recipeId] : [])), { mineshaft: opts.mineshaft, farm: opts.farm });
  for (const n of list as TheirNode[]) {
    if (!n || typeof n !== "object" || (n.type !== undefined && n.type !== "recipe") || typeof n.recipeId !== "string") continue;
    const sp = specialOf.get(n) ?? null;
    const mine = sp?.recipeId ?? map.recipes[n.recipeId];
    if (!mine || !data.recipes.has(mine)) {
      const u = unknown.get(n.recipeId) ?? { id: n.recipeId, label: map.missing?.[n.recipeId] ?? n.recipeId, nodes: 0 };
      u.nodes++;
      unknown.set(n.recipeId, u);
      if (n.isTarget === true) targetLost = true;
      continue;
    }
    const id = `n${nodes.length + 1}`;
    if (typeof n.id === "string") ours.set(n.id, id);
    const machines = (num(n.machineCount) && n.machineCount >= 0 ? n.machineCount : 1) * (sp?.machinesFactor ?? 1);
    if (typeof n.groupId === "string" && n.groupId) theirGroupOf.set(id, n.groupId);
    const settings = settingsOf(n);
    if (sp) {
      special.add(id);
      if (sp.lost.length) lostSettings.push({ label: map.missing?.[n.recipeId] ?? n.recipeId, settings: sp.lost });
    }
    // Leurs réglages restent sur le nœud (affichage, export), avec leur identifiant de recette.
    nodes.push({ id, recipeId: mine, machines, ...(sp ? { settings: { pw: n.recipeId, ...settings } } : {}), x: num(n.position?.x) ? Math.round(n.position!.x) : 0, y: num(n.position?.y) ? Math.round(n.position!.y) : 0 });
    if (n.isTarget === true && !target) {
      const item = mainOutput(data, mine, world);
      if (item) {
        target = { node: id, item };
        const rc = data.recipes.get(mine)!;
        const q = rc.outputs[item];
        if (typeof q === "number" && q > 0 && rc.durationS && machines > 0) rate = Math.round(((machines * q) / rc.durationS) * 60 * 1000) / 1000;
      }
    }
  }
  const edges: GraphEdge[] = [];
  let droppedEdges = 0;
  for (const e of edgesIn) {
    const from = typeof e?.source === "string" ? ours.get(e.source) : undefined;
    const to = typeof e?.target === "string" ? ours.get(e.target) : undefined;
    const a = from ? nodes.find((n) => n.id === from) : undefined;
    const b = to ? nodes.find((n) => n.id === to) : undefined;
    // Boucle d'un nœud sur lui-même (Coke Production qui reprend son Coke Fuel, Boiler et son eau) : nos recettes
    // sont nettes, la boucle est déjà dans le nœud. Rien de perdu ; l'export la recrée.
    if (a && a === b) continue;
    const byRank = (n: GraphNode | undefined, side: "outputs" | "inputs", i: unknown) => (n && num(i) && !special.has(n.id) ? Object.keys(data.recipes.get(n.recipeId)![side])[i] : undefined);
    const ro = byRank(a, "outputs", e.sourceIndex), ri = byRank(b, "inputs", e.targetIndex);
    // Produits communs aux deux nœuds ; le rang tranche s'il y en a plusieurs.
    const common = a && b ? recipePorts(data, a.recipeId, world).outs.filter((x) => recipePorts(data, b.recipeId, world).ins.includes(x)) : [];
    const out = ro && ro === ri && common.includes(ro) ? ro : common.length === 1 ? common[0] : common.find((x) => x === ro || x === ri);
    const ok = a && b && out && a.id !== b.id && !edges.some((x) => x.id === edgeId(a.id, b.id, out));
    if (!ok) {
      droppedEdges++;
      continue;
    }
    edges.push({ id: edgeId(a!.id, b!.id, out!), from: a!.id, to: b!.id, item: out! });
  }
  // Groupes : leurs nœuds de type « group » (nom, replié) ; un groupe sans membre gardé est laissé de côté.
  // Notre boîte se pose au coin de ses nœuds : leur position du groupe n'est pas reprise.
  const groups: GraphGroup[] = [];
  for (const gn of list as TheirNode[]) {
    if (!gn || typeof gn !== "object" || gn.type !== "group" || typeof gn.id !== "string") continue;
    const members = nodes.filter((n) => theirGroupOf.get(n.id) === gn.id);
    if (!members.length) continue;
    const gid = `g${groups.length + 1}`;
    groups.push({ id: gid, name: typeof gn.label === "string" && gn.label.trim() ? gn.label.trim() : gid, ...(gn.collapsed === true ? { collapsed: true } : {}) });
    for (const m of members) m.group = gid;
  }
  const name = typeof r.name === "string" && r.name.trim() ? r.name.trim() : (opts.fileName ?? "").replace(/(_save)?\.json$/i, "") || "Industrialist Calculator";
  return { graph: { nodes, edges, target, rate, ...(groups.length ? { groups } : {}) }, name, unknown: [...unknown.values()], droppedEdges, targetLost, lostSettings, data };
}
