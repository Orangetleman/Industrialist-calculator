import { describe, expect, it } from "vitest";
import itemsJson from "../../../data/items.json";
import machinesJson from "../../../data/machines.json";
import recipesJson from "../../../data/recipes.json";
import researchJson from "../../../data/research.json";
import energyJson from "../../../data/energy.json";
import overridesJson from "../../../data/overrides.json";
import portsJson from "../../../data/ports.json";
import logisticsJson from "../../../data/logistics.json";
import powerJson from "../../../data/power.json";
import relevesJson from "../../../data/releves.json";
import { buildGameData, type RawFiles } from "../data.ts";
import type { LogisticsFile, PortsFile, PowerFile } from "../extension-types.ts";
import type { OverridesFile } from "../types.ts";
import { solve } from "../solve.ts";
import { buildCatalog } from "./catalog.ts";
import { designFactory, factoryInput, type FactoryOptions } from "./factory.ts";
import { buildSandboxCatalog, cellsOf, computeSandbox } from "../sandbox/index.ts";
import { layoutFromFactory } from "../schematic/convert.ts";

const { data } = buildGameData({ items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson } as unknown as RawFiles, [overridesJson as unknown as OverridesFile]);
const files = { ports: portsJson as unknown as PortsFile, logistics: logisticsJson as unknown as LogisticsFile, power: powerJson as unknown as PowerFile, releves: relevesJson };
const sb = buildSandboxCatalog(data, files);
const cat = buildCatalog(files.logistics, files.power, (relevesJson as { poleRangeTiles: Record<string, number> }).poleRangeTiles);
const fluid = (id: string) => !!data.items.get(id)?.isFluid;
const name = (id: string) => data.items.get(id)?.name ?? data.machines.get(id)?.name ?? id;
const outOrder = (id: string) => { const r = data.recipes.get(id); return r ? Object.keys(r.outputs) : undefined; };

function factory(item: string, perMin: number, options: FactoryOptions) {
  const plan = solve(data, { unlocked: new Set(data.nodes.keys()) }, { item, ratePerMin: perMin, criterion: "energy", tiers: false });
  return designFactory(factoryInput(plan, { name, isFluid: fluid, machine: (id) => data.machines.get(id) ?? null, ports: files.ports.machines, sb, outOrder }, cat, { w: 100000, h: 100000 }, { priority: ["place", "forme", "prix", "pieces"] }, { glue: false, ...options }));
}

describe("croisements rusty et croisements évités (retours du 2026-12-13)", () => {
  it("catalogue : Rusty Pipe Intersection 2 × 2, 250 $, 6/s ; fluide + objets 3 × 3", () => {
    expect(cat.rusty.objet).toMatchObject({ id: "rusty-pipe-intersection", price: 250, flowPerSec: 6, cells: 2 });
    expect(cat.rusty.fluide).toMatchObject({ id: "rusty-fluid-pipe-intersection", cells: 2 });
    expect(cat.rusty.mixte).toMatchObject({ id: "rusty-fluid-pipe-and-item-intersection", cells: 3 });
  });

  it("même plan, des croisements en Rusty là où le débit le permet ; le schéma n'a ni chevauchement ni flux à l'envers", () => {
    const base = factory("8x-microchip", 8, {});
    const f = factory("8x-microchip", 8, { rusty: true });
    expect([f.W, f.H, f.stats.allCrossings]).toEqual([base.W, base.H, base.stats.allCrossings]);
    expect(f.rusty?.length ?? 0).toBeGreaterThan(0);
    for (const q of f.rusty!) {
      const o = f.cells.get(q.at)!;
      expect(o.kind === "tuyau" && !!o.cross).toBe(true);
    }
    const L = layoutFromFactory(f, sb, cat, fluid).layout;
    const seen = new Map<string, string>();
    for (const b of L.blocks) for (const [x, y] of cellsOf(sb.blocks.get(b.id)!, b)) {
      expect(seen.get(`${x},${y}`), `${b.id} sur ${seen.get(`${x},${y}`)} en ${x},${y}`).toBeUndefined();
      seen.set(`${x},${y}`, b.id);
    }
    expect(L.blocks.filter((b) => /^rusty-/.test(b.id)).length).toBe(f.rusty!.length);
    const R0 = computeSandbox(sb, layoutFromFactory(base, sb, cat, fluid).layout), R = computeSandbox(sb, L);
    const kinds = (r: typeof R) => r.alerts.map((a) => a.a.k).sort();
    expect(kinds(R)).toEqual(kinds(R0));
  }, 180_000);

  it("« Éviter » : moins de croisements entre modules", () => {
    const base = factory("8x-microchip", 8, {});
    const f = factory("8x-microchip", 8, { crossCost: 40 });
    expect(f.stats.crossings).toBeLessThanOrEqual(base.stats.crossings);
    console.log("croisements", base.stats.crossings, "→", f.stats.crossings, "cases", base.stats.pipeCells, "→", f.stats.pipeCells);
  }, 180_000);
});
