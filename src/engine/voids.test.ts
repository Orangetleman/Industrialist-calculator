// VID-01 : l'Electrolysis Plant et le Mineshaft Drill détruisent seuls leur surplus.
import { describe, expect, it } from "vitest";
import itemsJson from "../../data/items.json";
import machinesJson from "../../data/machines.json";
import recipesJson from "../../data/recipes.json";
import researchJson from "../../data/research.json";
import energyJson from "../../data/energy.json";
import { buildGameData, type RawFiles } from "./data.ts";
import { solve } from "./solve.ts";
import { factoryInput } from "./build/factory.ts";
import { portAssignments } from "./build/module.ts";
import type { PortsEntry } from "./extension-types.ts";
import type { SbCatalog, SbBlock } from "./sandbox/catalog.ts";
import { computeSandbox } from "./sandbox/compute.ts";
import { isVoided, voidedOutputs, voidedPerMin, voidsOutput } from "./voids.ts";

const { data } = buildGameData({ items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson } as unknown as RawFiles, []);
const player = { unlocked: new Set(data.nodes.keys()) };
const name = (id: string) => data.items.get(id)?.name ?? id;
const plan = solve(data, player, { item: "hydrogen", ratePerMin: 60, criterion: "machines", tiers: false, forced: { hydrogen: "electrolysis_plant_01" } });

describe("machines qui détruisent leur surplus", () => {
  it("seulement les machines sourcées", () => {
    expect(["mineshaft-drill", "electrolysis-plant", "air-separation-unit", "quarry"].map((m) => voidsOutput(m, "oxygen"))).toEqual([true, true, true, false]);
    expect(voidsOutput("air-separation-unit", "residue")).toBe(false);
  });

  it("hydrogène : l'oxygène en trop est détruit, ni évacué ni raccordé", () => {
    const st = plan.steps.find((s) => s.machine === "electrolysis-plant")!;
    expect(voidedPerMin(plan, "oxygen")).toBeCloseTo(30, 6);
    expect(voidedOutputs(plan, st)).toEqual(["oxygen"]);
    const look = { name, isFluid: (id: string) => !!data.items.get(id)?.isFluid, machine: (id: string) => data.machines.get(id) ?? null, ports: {} };
    const input = factoryInput(plan, look, { pipes: [], gates: {} } as never, { w: 100, h: 100 }, { priority: ["place", "forme", "prix", "pieces"] });
    expect(input.evac).toEqual([]);
    expect(input.steps.find((s) => s.key === st.key)!.req!.outputs.map((o) => o.item)).toEqual(["hydrogen"]);
  });

  it("Air Separation Unit : les gaz en trop sont détruits, le Residue reste à évacuer", () => {
    const p = solve(data, player, { item: "liquid-argon", ratePerMin: 180, criterion: "machines", tiers: false });
    const st = p.steps.find((s) => s.machine === "air-separation-unit")!;
    expect(voidedOutputs(p, st).sort()).toEqual(["liquid-nitrogen", "liquid-oxygen"]);
    expect(voidedPerMin(p, "residue")).toBe(0);
    expect(p.surplus.map((x) => x.item)).toContain("residue");
    const look = { name, isFluid: (id: string) => !!data.items.get(id)?.isFluid, machine: (id: string) => data.machines.get(id) ?? null, ports: {} };
    const input = factoryInput(p, look, { pipes: [], gates: {} } as never, { w: 100, h: 100 }, { priority: ["place", "forme", "prix", "pieces"] });
    expect(input.evac!.map((e) => e.item)).toEqual(["residue"]);
  });

  it("Air Separation Unit : toutes les machines posées consomment en continu et sortent tout leur Residue", () => {
    const p = solve(data, player, { item: "liquid-argon", ratePerMin: 60, criterion: "machines", tiers: false });
    const st = p.steps.find((s) => s.machine === "air-separation-unit")!;
    expect(st.machines).toBe(1);
    expect(st.energyAvg).toBe(20e6);
    expect(p.totals.energyAvg).toBe(p.totals.energyPeak);
    expect(p.surplus.find((x) => x.item === "residue")!.perMin).toBeCloseTo(60, 6);
    // Guide : besoin 1/3, Residue 1/s → 0,333/s, 40 ÷ 0,333 × 6 = 720 ticks.
    expect(JSON.stringify(p.warnings.find((w) => w.code === "marche-continue")!.message)).toContain("720");
    const full = solve(data, player, { item: "liquid-argon", ratePerMin: 180, criterion: "machines", tiers: false });
    expect(full.warnings.some((w) => w.code === "marche-continue")).toBe(false);
  });

  it("Air Separation Unit : un plan autonome produit le courant de la machine entière", () => {
    const p = solve(data, player, { item: "liquid-argon", ratePerMin: 60, criterion: "machines", tiers: false, selfPowered: true });
    expect(p.totals.energyProduced).toBeGreaterThanOrEqual(p.totals.energyAvg - 10);
  });

  it("le surplus d'une autre machine reste à évacuer ; un objet aussi demandé n'est pas « détruit »", () => {
    const steps = [
      { key: "a", machine: "electrolysis-plant", item: "hydrogen", demandPerMin: 60, byproducts: [{ item: "oxygen", perMin: 30 }] },
      { key: "b", machine: "autre", item: "x", demandPerMin: 1, byproducts: [{ item: "oxygen", perMin: 10 }] },
    ];
    expect(voidedPerMin({ steps, edges: [], surplus: [{ item: "oxygen", perMin: 40 }] }, "oxygen")).toBe(30);
    expect(isVoided({ steps, edges: [], surplus: [{ item: "oxygen", perMin: 40 }] }, steps[1]!, "oxygen")).toBe(false);
    expect(isVoided({ steps, edges: [], surplus: [{ item: "oxygen", perMin: 5 }] }, steps[0]!, "oxygen")).toBe(false);
  });

  it("module : le produit détruit garde son port (l'autre ne change pas de port)", () => {
    const port = (direction: string) => ({ type: "fluide", direction });
    const entry = { ports: [port("entrée"), port("sortie"), port("sortie")] } as unknown as PortsEntry;
    const a = portAssignments(entry, { inputs: [], outputs: [{ item: "hydrogen", perMin: 60, fluid: true }], voided: [{ item: "oxygen", perMin: 30, fluid: true }], outOrder: ["oxygen", "hydrogen"] });
    expect(a[0]!.map((x) => [x.item, x.port])).toEqual([["hydrogen", 2]]);
  });

  it("bac à sable : une sortie bouchée n'arrête pas l'Electrolysis Plant, mais arrête une autre machine", () => {
    const run = (id: string, item = "x") => {
      const base = { tier: null, cost: 0, poll: 0, incomplete: [] };
      const maker: SbBlock = { ...base, id, name: id, geo: { w: 1, h: 1, ports: [{ t: "o", d: "s", s: "S", c: 1 }] }, recipes: [{ id: "r", s: 1, in: {}, out: { [item]: 2 }, e: null }] } as SbBlock;
      const user: SbBlock = { ...base, id: "user", name: "user", geo: { w: 1, h: 1, ports: [{ t: "o", d: "e", s: "N", c: 1 }] }, recipes: [{ id: "u", s: 1, in: { [item]: 1 }, out: { y: 1 }, e: null }] } as SbBlock;
      const cat: SbCatalog = { blocks: new Map([[id, maker], ["user", user]]), items: new Map([[item, { name: item, fluid: false, price: 1 }], ["y", { name: "y", fluid: false, price: 1 }]]) } as unknown as SbCatalog;
      const layout = { blocks: [{ u: 0, id, x: 0, y: 0, r: 0 }, { u: 1, id: "user", x: 0, y: 1, r: 0 }], wires: [] } as never;
      return [...computeSandbox(cat, layout).machines.values()].map((m) => m.f);
    };
    expect(run("autre")[0]).toBeCloseTo(0.5, 3);
    expect(run("electrolysis-plant").map((f) => Math.round(f * 1000) / 1000)).toEqual([1, 1]);
    expect(run("air-separation-unit")[0]).toBeCloseTo(1, 3);
    expect(run("air-separation-unit", "residue")[0]).toBeCloseTo(0.5, 3);
  });
});
