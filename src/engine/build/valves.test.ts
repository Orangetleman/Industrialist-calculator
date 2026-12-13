// Valve bypass des têtes de forage (retours du 2026-12-13, lot 4) : une Item Valve Control par té du collecteur.
import { describe, expect, it } from "vitest";
import itemsJson from "../../../data/items.json";
import machinesJson from "../../../data/machines.json";
import recipesJson from "../../../data/recipes.json";
import researchJson from "../../../data/research.json";
import energyJson from "../../../data/energy.json";
import overridesJson from "../../../data/overrides.json";
import mineshaftJson from "../../../data/mineshaft.json";
import portsJson from "../../../data/ports.json";
import logisticsJson from "../../../data/logistics.json";
import powerJson from "../../../data/power.json";
import relevesJson from "../../../data/releves.json";
import { buildGameData, type RawFiles } from "../data.ts";
import type { LogisticsFile, PortsFile, PowerFile } from "../extension-types.ts";
import type { OverridesFile } from "../types.ts";
import type { MineshaftFile } from "../mineshaft.ts";
import { solve } from "../solve.ts";
import { buildCatalog } from "./catalog.ts";
import { designFactory, factoryInput, type FactoryOptions } from "./factory.ts";
import { buildSandboxCatalog, cellsOf, computeSandbox } from "../sandbox/index.ts";
import { layoutFromFactory } from "../schematic/convert.ts";

const { data } = buildGameData({ items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson, mineshaft: mineshaftJson as unknown as MineshaftFile } as unknown as RawFiles, [overridesJson as unknown as OverridesFile]);
const files = { ports: portsJson as unknown as PortsFile, logistics: logisticsJson as unknown as LogisticsFile, power: powerJson as unknown as PowerFile, releves: relevesJson };
const sb = buildSandboxCatalog(data, files);
const cat = buildCatalog(files.logistics, files.power, (relevesJson as { poleRangeTiles: Record<string, number> }).poleRangeTiles);
const fluid = (id: string) => !!data.items.get(id)?.isFluid;
const name = (id: string) => data.items.get(id)?.name ?? data.machines.get(id)?.name ?? id;
const outOrder = (id: string) => { const r = data.recipes.get(id); return r ? Object.keys(r.outputs) : undefined; };
const HEADS = (mineshaftJson as unknown as MineshaftFile).durability.heads.map((h) => h.item);
// Coal 352/s, place d'abord, tout débloqué : 8 Mineshaft Drill à 6 000 m (plan de Jolly).
const plan = solve(data, { unlocked: new Set(data.nodes.keys()), pollutionPct: 0 }, { item: "coal", ratePerMin: 352 * 60, criterion: "area", then: ["machines", "energy", "cost", "pollution", "raw", "steps"], tiers: false });
const factory = (options: FactoryOptions) => designFactory(factoryInput(plan, { name, isFluid: fluid, machine: (id) => data.machines.get(id) ?? null, ports: files.ports.machines, sb, outOrder }, cat, { w: 100000, h: 100000 }, { priority: ["place", "forme", "prix", "pieces"] }, { glue: false, ...options }));

describe("valve bypass des têtes de forage (retours du 2026-12-13, lot 4)", () => {
  it("catalogue et relevés : Item Valve Control 5 000 $, 1 × 3 cases ; une tête à la fois dans le Mineshaft Drill", () => {
    expect(cat.valve).toMatchObject({ id: "item-valve-control", price: 5000 });
    expect(files.ports.machines["item-valve-control"]!.footprint).toEqual({ w: 1, h: 3 });
    expect(files.ports.machines["mineshaft-drill"]!.ports.find((p) => p.items?.includes("steel-drill-head"))?.tip).toMatch(/max 1 unit/);
    expect(HEADS).toContain("steel-drill-head");
  });

  for (const full of [false, true]) {
    it(`${full ? "toute l'usine" : "module par module"} : 8 foreuses, 7 valves de 13 % à 50 % (1/8 chacune) ; le schéma n'a ni chevauchement ni alerte de plus`, () => {
      const steps = plan.steps.filter((s) => s.machine === "mineshaft-drill");
      expect(steps.map((s) => s.machines)).toEqual([8]);
      const f = factory({ full, valves: HEADS });
      expect(f.stats.valves).toEqual({ n: 7, cost: 35000, skipped: 0 });
      expect(f.valves!.map((v) => v.pct).sort((a, b) => a - b)).toEqual([12.5, 14.29, 16.67, 20, 25, 33.33, 50]);
      for (const v of f.valves!) expect(v.cells).toHaveLength(3);
      const L = layoutFromFactory(f, sb, cat, fluid).layout;
      const seen = new Map<string, string>();
      for (const b of L.blocks) for (const [x, y] of cellsOf(sb.blocks.get(b.id)!, b)) {
        expect(seen.get(`${x},${y}`), `${b.id} sur ${seen.get(`${x},${y}`)} en ${x},${y}`).toBeUndefined();
        seen.set(`${x},${y}`, b.id);
      }
      expect(L.blocks.filter((b) => b.id === "item-valve-control")).toHaveLength(7);
      // Même plan sans les valves : mêmes alertes du bac à sable (aucun flux coupé, aucune machine de plus en manque).
      const R = computeSandbox(sb, L), R0 = computeSandbox(sb, layoutFromFactory({ ...f, valves: undefined }, sb, cat, fluid).layout);
      const kinds = (r: typeof R) => r.alerts.map((a) => a.a.k).sort();
      expect(kinds(R)).toEqual(kinds(R0));
      expect(R.cuts).toEqual([]);
    }, 240_000);
  }

  it("sans l'option : aucune valve", () => {
    const f = factory({});
    expect(f.valves).toBeUndefined();
    expect(f.stats.valves).toBeUndefined();
  }, 240_000);
});
