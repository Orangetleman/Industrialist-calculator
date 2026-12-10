// Moteur diesel modulaire câblé comme une machine ordinaire, par les ports relevés de ses blocs (100 MMF/s).
import { describe, expect, it } from "vitest";
import energyJson from "../../../data/energy.json";
import itemsJson from "../../../data/items.json";
import logisticsJson from "../../../data/logistics.json";
import machinesJson from "../../../data/machines.json";
import modularJson from "../../../data/modular.json";
import overridesJson from "../../../data/overrides.json";
import portsJson from "../../../data/ports.json";
import powerJson from "../../../data/power.json";
import recipesJson from "../../../data/recipes.json";
import relevesJson from "../../../data/releves.json";
import researchJson from "../../../data/research.json";
import { buildGameData, type RawFiles } from "../data.ts";
import type { LogisticsFile, PortsFile, PowerFile } from "../extension-types.ts";
import type { ModularFile } from "../modular.ts";
import { solve } from "../solve.ts";
import type { OverridesFile } from "../types.ts";
import { designDiesel, DIESEL_IDS } from "./assembly.ts";
import { buildCatalog } from "./catalog.ts";
import { composite, unitBlocks } from "./composite.ts";
import { designFactory, factoryInput, type FactoryPlan } from "./factory.ts";
import { STEP, type Dir } from "./geometry.ts";
import { portAssignments } from "./module.ts";

const file = modularJson as unknown as ModularFile;
const cat = buildCatalog(logisticsJson as unknown as LogisticsFile, powerJson as unknown as PowerFile, (relevesJson as { poleRangeTiles: Record<string, number> }).poleRangeTiles);
const { data } = buildGameData({ items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson, modular: file } as unknown as RawFiles, [overridesJson as unknown as OverridesFile]);
const ports = (portsJson as unknown as PortsFile).machines;
const size = (id: string) => ({ w: data.machines.get(id)!.size!.w, h: data.machines.get(id)!.size!.l });
const name = (id: string) => data.items.get(id)?.name ?? data.machines.get(id)?.name ?? id;
const ctx = { unlocked: new Set(data.nodes.keys()), pollutionPct: 0 } as never;
const planOf = (mf: number, energySource: "auto" | "mde") => solve(data, ctx, { item: "", energyMFps: mf, energySource, diesel: "moteur:32cyl-af14-t59", ratePerMin: 0, criterion: "machines", then: ["cost", "raw", "pollution", "area"], tiers: false } as never);
const unitFor = (recipe: string) => composite(recipe, "moteur diesel", 1000, designDiesel(data.recipes.get(recipe)!.parts!, 1, size, ports).blocks, ports);
const factory = (plan: ReturnType<typeof solve>, full: boolean) => {
  const st = plan.steps.find((s) => s.recipeId.startsWith("moteur:"))!;
  const unit = unitFor(st.recipeId);
  const look = { name, isFluid: (id: string) => !!data.items.get(id)?.isFluid, machine: (id: string) => data.machines.get(id) ?? null, ports, unit: (key: string) => (key === st.key ? unit : null) };
  return { st, unit, u: designFactory(factoryInput(plan as never, look, cat, { w: 100_000, h: 100_000 }, { priority: ["place", "forme", "prix", "pieces"] }, { full })) };
};

/** Cases atteintes depuis `start` en suivant les tuyaux d'une même ressource (ceux de l'usine et des modules). */
function reach(u: FactoryPlan, item: string, start: string[]): Set<string> {
  const links = new Map<string, Set<Dir>>();
  const add = (k: string, l: Iterable<Dir>) => { const s = links.get(k) ?? new Set(); for (const d of l) s.add(d); links.set(k, s); };
  const isItem = (net: string, mod?: FactoryPlan["boxes"][number]): boolean => {
    if (mod) return mod.mod!.nets.find((n) => n.id === net)?.item === item;
    const i = net.indexOf("~");
    if (i >= 0) return isItem(net.slice(i + 1), u.boxes.find((b) => b.key === net.slice(0, i))!);
    return u.nets.find((n) => n.id === net)?.item === item;
  };
  for (const [k, o] of u.cells) {
    if (o.kind !== "tuyau") continue;
    if (isItem(o.net)) add(k, o.links);
    if (o.cross && isItem(o.cross.net)) add(k, o.cross.links);
  }
  if (!u.full)
    for (const b of u.boxes) for (const p of b.mod?.pieces ?? []) {
      const k = `${b.x + p.x},${b.y + p.y}`;
      if (isItem(p.net, b)) add(k, p.links);
      if (p.crossNet && isItem(p.crossNet, b)) add(k, p.crossLinks ?? []);
    }
  const seen = new Set(start.filter((k) => links.has(k)));
  const todo = [...seen];
  while (todo.length) {
    const k = todo.pop()!;
    const [x, y] = k.split(",").map(Number) as [number, number];
    for (const d of links.get(k)!) {
      const n = `${x + STEP[d].x},${y + STEP[d].y}`;
      if (links.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); }
    }
  }
  return seen;
}

describe("moteur diesel modulaire : une machine composée", () => {
  it("ses ports sont ceux de ses blocs ; une deuxième entrée de carburant reçoit aussi le carburant", () => {
    const plan = planOf(100e6, "auto");
    const st = plan.steps.find((s) => s.recipeId.startsWith("moteur:"))!;
    expect(st.machines).toBe(34);
    const c = unitFor(st.recipeId);
    expect(c.entry.footprint).toEqual({ w: 38, h: 6 });
    expect(c.entry.ports.filter((p) => p.type === "fluide")).toMatchObject([{ side: "gauche", cell: 6, direction: "entrée", twin: DIESEL_IDS.fuel }]);
    const two = data.recipes.get(st.recipeId)!.parts!.map((p) => (p.machine === DIESEL_IDS.fuel ? { ...p, count: 2 } : p));
    const c2 = composite("x", "x", null, designDiesel(two, 1, size, ports).blocks, ports);
    const req = { inputs: [{ item: "refined-diesel", perMin: 1, fluid: true }], outputs: [] };
    expect(c2.entry.ports.length).toBe(2);
    for (const a of portAssignments(c2.entry, req)) expect(a.map((q) => q.item)).toEqual(["refined-diesel", "refined-diesel"]);
  });

  it("les blocs tournent avec le moteur", () => {
    const b = [{ machine: "a", x: 0, y: 4, w: 2, h: 2, rot: 0 as const }];
    expect(unitBlocks({ x: 10, y: 20, w: 6, h: 38, rot: 1 }, b)).toMatchObject([{ x: 10, y: 20, rot: 1 }]);
    expect(unitBlocks({ x: 0, y: 0, w: 38, h: 6, rot: 2 }, b)).toMatchObject([{ x: 36, y: 0, rot: 2 }]);
  });

  it.each([[false, 100e6, "auto"], [true, 100e6, "auto"], [false, 20e6, "auto"]] as const)("usine entière %s, %s MF/s : le carburant arrive à chaque moteur", (full, mf, src) => {
    const { st, u } = factory(planOf(mf, src), full);
    const b = u.boxes.find((q) => q.key === st.key)!;
    expect(b.mod?.portsKnown).toBe(true);
    expect(b.mod!.machines.length).toBe(st.machines);
    expect(b.mod!.problems.filter((p) => p.level === "erreur")).toEqual([]);
    expect(u.problems.filter((q) => JSON.stringify(q).includes(st.key))).toEqual([]);
    // Module par module : toutes les liaisons de l'usine, eau comprise, trouvent un passage.
    if (!full) expect(u.problems.filter((q) => q.code === "fac.unrouted")).toEqual([]);
    const item = st.inputs[0]!.item;
    const portsAt = b.mod!.machines.map((m) => `${b.x + m.ports.find((p) => p.type === "fluide")!.cell.x},${b.y + m.ports.find((p) => p.type === "fluide")!.cell.y}`);
    const from = u.boxes.find((q) => q.key === u.nets.find((n) => n.item === item && n.to.includes(st.key))!.from)!;
    // Départ : les cases touchées par les ports de sortie des machines qui font le carburant.
    const start = from.mod!.machines.flatMap((m) => m.ports.map((p) => `${from.x + p.cell.x},${from.y + p.cell.y}`));
    const got = reach(u, item, start);
    expect(portsAt.filter((k) => !got.has(k))).toEqual([]);
  }, 180_000);
});
