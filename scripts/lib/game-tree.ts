// Recherches vues en jeu mais absentes (ou sous leur ancien nom) de l'arbre du wiki (Module:RS/Data) :
// data/releves.json, « researchTree ». Sans effet dès que le wiki porte le nouveau nom.

import { existsSync, readFileSync } from "node:fs";
import type { researchNodes } from "./wiki-extract.ts";

type RawNode = ReturnType<typeof researchNodes>[number];
type TreeFix = {
  rename?: { from: string; to: string; buildings: string[] }[];
  add?: { name: string; category: string; rp: number; parents: string[]; buildings: string[] }[];
};

export function withGameTree(nodes: RawNode[], path = "data/releves.json"): { nodes: RawNode[]; touched: string[] } {
  const fix: TreeFix = existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")).researchTree ?? {}) : {};
  const out = nodes.map((n) => ({ ...n, children: [...n.children] }));
  const touched: string[] = [];
  for (const r of fix.rename ?? []) {
    const n = out.find((x) => x.name === r.from);
    if (!n || out.some((x) => x.name === r.to)) continue;
    n.name = r.to;
    n.buildings = [...r.buildings];
    for (const p of out) p.children = p.children.map((c) => (c === r.from ? r.to : c));
    touched.push(r.to);
  }
  for (const a of fix.add ?? []) {
    if (out.some((x) => x.name === a.name)) continue;
    out.push({ name: a.name, category: a.category, rp: a.rp, children: [], buildings: [...a.buildings], reqItems: [] } as unknown as RawNode);
    for (const p of a.parents) {
      const n = out.find((x) => x.name === p);
      if (!n) throw new Error(`releves.json : parent de recherche inconnu « ${p} »`);
      n.children.push(a.name);
    }
    touched.push(a.name);
  }
  return { nodes: out, touched };
}
