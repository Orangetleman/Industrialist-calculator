// Modules repliés (rangées empilées) jugés par le simulateur du bac à sable, comme sur le site (2026-12-15) : sans lui,
// les tests voyaient des blocs repliés que le site refusait tous (tuyau principal de sortie à l'envers).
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
import { buildSandboxCatalog } from "../sandbox/index.ts";

const { data } = buildGameData({ items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson, mineshaft: mineshaftJson as unknown as MineshaftFile } as unknown as RawFiles, [overridesJson as unknown as OverridesFile]);
const files = { ports: portsJson as unknown as PortsFile, logistics: logisticsJson as unknown as LogisticsFile, power: powerJson as unknown as PowerFile, releves: relevesJson };
const sb = buildSandboxCatalog(data, files);
const cat = buildCatalog(files.logistics, files.power, (relevesJson as { poleRangeTiles: Record<string, number> }).poleRangeTiles);
const fluid = (id: string) => !!data.items.get(id)?.isFluid;
const name = (id: string) => data.items.get(id)?.name ?? data.machines.get(id)?.name ?? id;
import { BIG_MODULE, designModule, requestFromStep } from "./module.ts";

const PORTS = files.ports.machines;
const plan = solve(data, { unlocked: new Set(data.nodes.keys()) }, { item: "crankshaft", ratePerMin: 60, criterion: "energy", tiers: false });

describe("gros modules repliés, vérifiés par le bac à sable", () => {
  for (const item of ["raw-iron", "iron-ingot", "steel-rod", "crankshaft"]) {
    it(`60 machines pour ${item} : replié, accepté, presque carré`, () => {
      const s = plan.steps.find((x) => x.item === item)!;
      const m = data.machines.get(s.machine)!;
      const r0 = requestFromStep(s, fluid, m.cost)!;
      const k = 60 / r0.count;
      const req = { ...r0, count: 60, parts: undefined, inputs: r0.inputs.map((f) => ({ ...f, perMin: f.perMin * k })), outputs: r0.outputs.map((f) => ({ ...f, perMin: f.perMin * k })) };
      expect(req.count).toBeGreaterThanOrEqual(BIG_MODULE);
      const mod = designModule(req, PORTS[m.id] ?? null, m.size, cat, name, sb);
      expect(mod.checked).toBe(true);
      expect(mod.problems.filter((p) => p.level === "erreur")).toEqual([]);
      expect(mod.folds).toBeGreaterThan(1);
      expect(mod.big).toBe(true);
      expect(Math.max(mod.width, mod.height)).toBeLessThanOrEqual(1.5 * Math.min(mod.width, mod.height));
    });
  }
});
