import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import itemsJson from "../../data/items.json";
import { decodeDesign, RENAMED_ITEMS, renameIds, renameStored } from "./renamed.ts";

const items = new Set(itemsJson.items.map((i) => i.id));

describe("objets renommés par une mise à jour du jeu", () => {
  it("l'ancien nom a disparu des données, le nouveau y est", () => {
    for (const [a, b] of Object.entries(RENAMED_ITEMS)) {
      expect(items.has(a)).toBe(false);
      expect(items.has(b)).toBe(true);
    }
  });
  it("met à jour valeurs, clés et liaisons, sans toucher au reste", () => {
    const x = { item: "refined-gas", e: [{ id: "n1>n2:refined-gas" }], "refined-gas": 3, autre: "unrefined-gas" };
    expect(renameIds(x)).toEqual({ item: "methane", e: [{ id: "n1>n2:methane" }], methane: 3, autre: "unrefined-gas" });
    const y = { a: [1, { b: "coal" }] };
    expect(renameIds(y)).toBe(y);
  });
  it("reprend le stockage du site, pas les autres clés", () => {
    const m = new Map([["ind-calc:v1:graph", '{"item":"refined-gas"}'], ["autre", "refined-gas"]]);
    renameStored({ get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage);
    expect([...m.values()]).toEqual(['{"item":"methane"}', "refined-gas"]);
  });
  it("un lien donné avant la 1.1 s'ouvre avec le Methane", async () => {
    const lines = readFileSync(new URL("../../tests/fixtures/liens-v1.txt", import.meta.url), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#"));
    const all = JSON.stringify(await Promise.all(lines.map((l) => decodeDesign(l.slice(l.indexOf("\t") + 1)))));
    expect(all).toContain('"methane"');
    expect(all).not.toContain("refined-gas");
  });
});
