// Export du graphe vers le format d'Industrialist Calculator (Pollywrath, MIT) : le fichier
// « <Nom>_save.json » que son panneau « Saves » relit. La table data/pollywrath-map.json (leur
// recette → la nôtre, établie par contenu) est inversée ; une recette sans équivalent chez eux est
// signalée et son nœud laissé de côté, jamais remplacée par une autre.
//
// Leurs arêtes désignent les prises par leur rang dans la liste des entrées / sorties de la recette.
// On prend le rang dans nos listes (data/recipes.json) : sur le graphe tutoriel « Gearbox » de leur
// dépôt, les 21 arêtes entre recettes connues tombent toutes juste ainsi (voir data/a-verifier.md).

import type { GameData } from "../data.ts";
import type { Graph, NodeId } from "./model.ts";
import { importSpecial, specialFor } from "./pollywrath-special.ts";
import type { MineshaftFile } from "../mineshaft.ts";
import { farmBlocks, type FarmRates } from "../modular-calc.ts";

/** Même forme que la table lue par l'import (src/ui/pollywrath-import.ts). */
export type PollywrathMapFile = {
  recipes: Record<string, string>;
  missing?: Record<string, string>;
  /** Ordre des prises de leurs recettes spéciales (et sorties du Mineshaft Drill par profondeur). */
  special?: Record<string, { ins: string[]; outs: string[]; depthOutputs?: Record<string, string[]> }>;
};

export type PollywrathNode = {
  id: string;
  type: "recipe";
  recipeId: string;
  machineCount: number;
  inputOrder: number[];
  outputOrder: number[];
  position: { x: number; y: number };
  settings: Record<string, unknown>;
  isTarget?: true;
  /** Groupe du nœud (leur nœud de type « group ») ; caché tant que le groupe est replié. */
  groupId?: string;
  hidden?: true;
};
/**
 * Leur groupe (src/types/saves.ts, SavedGroupNode, relevé dans leur dépôt au commit 1c9ff48) : un nœud à
 * part ; ses membres portent `groupId`. Les prises mandataires sont les prises de membres reliées hors du
 * groupe, « <nœud>-input-<rang> » / « <nœud>-output-<rang> », dans l'ordre des arêtes (leur collapseGroup).
 */
export type PollywrathGroupNode = {
  id: string;
  type: "group";
  label: string;
  collapsed: boolean;
  inputProxyHandleIds: string[];
  outputProxyHandleIds: string[];
  position: { x: number; y: number };
};
export type PollywrathEdge = { id: string; source: string; sourceIndex: number; target: string; targetIndex: number };
export type PollywrathSave = {
  id: string;
  name: string;
  timestamp: number;
  data: { version: 2; nodes: (PollywrathNode | PollywrathGroupNode)[]; edges: PollywrathEdge[]; globalSettings?: { global_pollution: number } };
};

export type PollywrathExport = {
  save: PollywrathSave;
  /** Nœuds laissés de côté : leur recette n'a pas d'équivalent dans leur calculateur. */
  missing: { node: NodeId; recipeId: string }[];
  /** Liaisons perdues avec ces nœuds. */
  droppedEdges: number;
  /** La cible fait partie des nœuds laissés de côté (leur graphe n'aura pas de cible). */
  targetLost: boolean;
};

/** Notre recette → la leur (la première dans l'ordre alphabétique si plusieurs y mènent). */
export function invertPollywrathMap(map: PollywrathMapFile): Map<string, string> {
  const out = new Map<string, string>();
  for (const theirs of Object.keys(map.recipes).sort()) {
    const ours = map.recipes[theirs]!;
    if (!out.has(ours)) out.set(ours, theirs);
  }
  return out;
}

export function exportPollywrath(
  g: Graph,
  data: GameData,
  map: PollywrathMapFile,
  opts: { name?: string; pollutionPct?: number | null; now?: number; mineshaft?: MineshaftFile | null; farm?: FarmRates | null } = {},
): PollywrathExport {
  const inverse = invertPollywrathMap(map);
  const now = opts.now ?? Date.now();
  const tag = now.toString(36);
  const theirId = (id: NodeId) => `n-${tag}-${id}`;
  const missing: PollywrathExport["missing"] = [];
  const nodes: PollywrathNode[] = [];
  const kept = new Set<NodeId>();
  // Prises de leurs recettes spéciales, dans leur ordre (par nœud exporté) ; les autres suivent notre ordre.
  const portsOf = new Map<NodeId, { ins: string[]; outs: string[] }>();
  for (const n of g.nodes) {
    const r = data.recipes.get(n.recipeId);
    // Nœud venu de chez eux : sa recette et ses réglages d'origine ; sinon leur recette spéciale qui y mène.
    const imported = typeof n.settings?.pw === "string" ? { theirId: n.settings.pw, settings: Object.fromEntries(Object.entries(n.settings).filter(([k]) => k !== "pw")) } : null;
    let sp = imported ?? specialFor(n.recipeId);
    let count = n.machines;
    if (!sp && n.recipeId === "tree_01" && opts.farm) {
      const b = farmBlocks(opts.farm, n.machines);
      sp = { theirId: "r_tree_farm_01", settings: { tree_count: b.trees, harvester_count: b.harvesters, sprinkler_count: b.sprinklers, outputs_count: Math.max(1, b.outputs) } };
      count = 1;
    } else if (imported) {
      // Leur nombre de machines (Tree Farm : nos arbres récoltés ÷ ceux d'une de leurs fermes).
      const f = importSpecial(imported.theirId, imported.settings, data, { mineshaft: opts.mineshaft, farm: opts.farm })?.machinesFactor ?? 1;
      count = f > 0 ? n.machines / f : n.machines;
    }
    const theirs = sp?.theirId ?? inverse.get(n.recipeId);
    if (!theirs || !r) {
      missing.push({ node: n.id, recipeId: n.recipeId });
      continue;
    }
    kept.add(n.id);
    const range = (k: number) => Array.from({ length: k }, (_, i) => i);
    const known = sp ? map.special?.[theirs] : undefined;
    if (sp && theirs === "r_mineshaft_drill_01") {
      const s = sp.settings;
      const file = opts.mineshaft;
      const head = file?.durability.heads.find((h) => h.id === s.drill_head)?.item;
      const acid = file?.durability.acids.find((a) => a.id === s.acid_type)?.item;
      const ins = [head, acid, s.has_machine_oil === "Yes" ? file?.oil.item : undefined].filter((x): x is string => !!x);
      portsOf.set(n.id, { ins, outs: known?.depthOutputs?.[String(s.depth)] ?? [] });
    } else if (sp && theirs === "r_tree_farm_01") portsOf.set(n.id, { ins: ["water"], outs: ["oak-log"] });
    else if (known) portsOf.set(n.id, { ins: known.ins, outs: known.outs });
    const ports = portsOf.get(n.id);
    nodes.push({
      id: theirId(n.id),
      type: "recipe",
      recipeId: theirs,
      machineCount: count,
      inputOrder: range(ports?.ins.length ?? Object.keys(r.inputs).length),
      outputOrder: range(ports?.outs.length ?? Object.keys(r.outputs).length),
      position: { x: Math.round(n.x), y: Math.round(n.y) },
      settings: sp?.settings ?? {},
      ...(g.target?.node === n.id ? { isTarget: true as const } : {}),
    });
  }
  // Groupes (G5) : ceux qui gardent au moins un nœud exporté ; les membres d'un groupe replié sont cachés.
  const groups = (g.groups ?? []).filter((x) => g.nodes.some((n) => n.group === x.id && kept.has(n.id)));
  const groupOf = new Map<NodeId, (typeof groups)[number]>();
  for (const n of g.nodes) {
    const grp = groups.find((x) => x.id === n.group);
    if (grp && kept.has(n.id)) groupOf.set(n.id, grp);
  }
  const theirGroup = (gid: string) => `g-${tag}-${gid}`;
  for (const node of nodes) {
    const grp = groupOf.get(node.id.slice(`n-${tag}-`.length));
    if (!grp) continue;
    node.groupId = theirGroup(grp.id);
    if (grp.collapsed) node.hidden = true;
  }
  const edges: PollywrathEdge[] = [];
  let droppedEdges = 0;
  for (const e of g.edges) {
    const a = g.nodes.find((n) => n.id === e.from);
    const b = g.nodes.find((n) => n.id === e.to);
    const sourceIndex = a ? (portsOf.get(a.id)?.outs ?? Object.keys(data.recipes.get(a.recipeId)?.outputs ?? {})).indexOf(e.item) : -1;
    const targetIndex = b ? (portsOf.get(b.id)?.ins ?? Object.keys(data.recipes.get(b.recipeId)?.inputs ?? {})).indexOf(e.item) : -1;
    if (!kept.has(e.from) || !kept.has(e.to) || sourceIndex < 0 || targetIndex < 0) {
      droppedEdges++;
      continue;
    }
    edges.push({ id: `e-${tag}-${edges.length}`, source: theirId(e.from), sourceIndex, target: theirId(e.to), targetIndex });
  }
  // Recette qui reprend un de ses produits (Coke Production, Boiler) : chez nous elle est nette ; chez eux, sans boucle,
  // l'entrée attendrait un autre fournisseur. La boucle du nœud sur lui-même rend le même graphe (import : absorbée).
  for (const n of g.nodes) {
    const r = data.recipes.get(n.recipeId);
    if (!kept.has(n.id) || !r) continue;
    const ports = portsOf.get(n.id) ?? { ins: Object.keys(r.inputs), outs: Object.keys(r.outputs) };
    for (const item of ports.outs) {
      const targetIndex = ports.ins.indexOf(item);
      if (targetIndex >= 0 && item in r.inputs && item in r.outputs) edges.push({ id: `e-${tag}-${edges.length}`, source: theirId(n.id), sourceIndex: ports.outs.indexOf(item), target: theirId(n.id), targetIndex });
    }
  }
  const groupNodes: PollywrathGroupNode[] = [];
  for (const grp of groups) {
    const members = g.nodes.filter((n) => groupOf.get(n.id) === grp);
    const ins: string[] = [];
    const outs: string[] = [];
    for (const e of edges) {
      const src = members.some((n) => theirId(n.id) === e.source);
      const dst = members.some((n) => theirId(n.id) === e.target);
      const h = src && !dst ? `${e.source}-output-${e.sourceIndex}` : !src && dst ? `${e.target}-input-${e.targetIndex}` : null;
      if (h) (src ? outs : ins).includes(h) || (src ? outs : ins).push(h);
    }
    groupNodes.push({
      id: theirGroup(grp.id),
      type: "group",
      label: grp.name,
      collapsed: !!grp.collapsed,
      inputProxyHandleIds: ins,
      outputProxyHandleIds: outs,
      // Coin haut gauche de ses nœuds (là où notre boîte repliée se pose) ; déplié, leur site le recalcule.
      position: { x: Math.round(Math.min(...members.map((n) => n.x))), y: Math.round(Math.min(...members.map((n) => n.y))) },
    });
  }
  const save: PollywrathSave = {
    id: `save-${tag}-0`,
    name: opts.name?.trim() || "Industrialist",
    timestamp: now,
    data: { version: 2, nodes: [...nodes, ...groupNodes], edges, ...(typeof opts.pollutionPct === "number" ? { globalSettings: { global_pollution: opts.pollutionPct } } : {}) },
  };
  return { save, missing, droppedEdges, targetLost: !!g.target && !kept.has(g.target.node) };
}
