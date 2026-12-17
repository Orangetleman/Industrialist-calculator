import { describe, expect, it } from "vitest";
import energyJson from "../../data/energy.json";
import itemsJson from "../../data/items.json";
import machinesJson from "../../data/machines.json";
import recipesJson from "../../data/recipes.json";
import researchJson from "../../data/research.json";
import { evalRecipe } from "./choose.ts";
import { buildGameData, type RawFiles } from "./data.ts";
import { asuResidue, logsMultiplier, TREE_SCRUBBER, TREE_SCRUBBER_RECIPE, treeScrubberPollution, treeScrubberResidue } from "./game-settings.ts";
import { solve } from "./solve.ts";

const files = { items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson } as unknown as RawFiles;
const { data } = buildGameData(files);
const unlocked = new Set(data.nodes.keys());

describe("réglages de partie (S50)", () => {
  it("Residue de l'ASU : formule du wiki", () => {
    expect([asuResidue(-45), asuResidue(10), asuResidue(25), asuResidue(200), asuResidue(900)]).toEqual([1, 1, 2.5, 20, 20]);
    const e = evalRecipe(data, data.recipes.get("air_separation_unit_01")!, 50);
    expect(e.net.residue).toBe(5);
  });

  it("bûches : +50 % seulement avec l'Igloo, de décembre à février", () => {
    expect([12, 1, 2].map((m) => logsMultiplier(m, true))).toEqual([1.5, 1.5, 1.5]);
    expect(logsMultiplier(3, true)).toBe(1);
    expect(logsMultiplier(1, false)).toBe(1);
    const tree = data.recipes.get("tree_01")!;
    expect(evalRecipe(data, tree, 10, { month: 1, igloo: true }).net["oak-log"]).toBe(3);
    expect(evalRecipe(data, tree, 10, { month: 7, igloo: true }).net["oak-log"]).toBe(2);
  });

  it("Tree Scrubber : −3,88 %/h à 0 %, à l'arrêt sous −1 500 % mais boit encore", () => {
    expect(treeScrubberPollution(0)).toBeCloseTo(-3.88, 6);
    expect(treeScrubberPollution(100)).toBeLessThan(treeScrubberPollution(0));
    expect(treeScrubberPollution(-1501)).toBe(0);
    expect(treeScrubberResidue(-1501)).toBe(0);
    expect(evalRecipe(data, data.recipes.get(TREE_SCRUBBER_RECIPE)!, -1501).recipe.inputs.water).toBe(18);
  });

  it("le plan suit la pollution et le mois", () => {
    const req = { item: "oak-log", ratePerMin: 60, criterion: "machines", tiers: false } as const;
    const n = (p: object) => solve(data, { unlocked, pollutionPct: 10, ...p }, req).steps.find((s) => s.item === "oak-log")!.machinesExact;
    expect(n({ month: 1, igloo: true })).toBeLessThan(n({ month: 7, igloo: true }));
    expect(n({ pollutionPct: 25 })).toBeLessThan(n({ pollutionPct: 150 }));
  });

  it("ASU (POL-14) : hors de « valeurs à vérifier », posée seulement si une machine entière vaut le coup", () => {
    const uses = (item: string, ratePerMin: number, criterion: "machines" | "energy") => solve(data, { unlocked }, { item, ratePerMin, criterion, tiers: false }).steps.some((s) => s.machine === "air-separation-unit");
    expect(uses("argon", 60, "machines")).toBe(true); // seule source
    expect(uses("oxygen", 6000, "machines")).toBe(true); // 3 machines au lieu de 101
    expect(uses("oxygen", 600, "energy")).toBe(false); // 20 MMF/s pour une ASU presque à l'arrêt
    expect(uses("light-oil", 60, "machines")).toBe(false); // à égalité de machines, pas de sous-produits en plus
    expect(uses("8x-microchip", 8, "machines")).toBe(false); // 3 % d'une ASU : l'usine validée reste telle quelle (Vaporizer de la 1.1 : 24 Oxygen/s)
    const forced = solve(data, { unlocked }, { item: "oxygen", ratePerMin: 600, criterion: "energy", tiers: false, forced: { "liquid-oxygen": "air_separation_unit_01", oxygen: "vaporizer_02" } });
    expect(forced.steps.some((s) => s.machine === "air-separation-unit")).toBe(true);
  });

  it("le Tree Scrubber attend d'être possédé", () => {
    expect(data.machines.get(TREE_SCRUBBER)?.unlockedBy).toBeNull();
    const req = { item: "residue", ratePerMin: 60, criterion: "machines", tiers: false } as const;
    const uses = (owned: string[]) => solve(data, { unlocked, owned: new Set(owned), pollutionPct: 10 }, { ...req, maxPollution: -1 }).steps.some((s) => s.machine === TREE_SCRUBBER);
    expect(uses([])).toBe(false);
  });
});

describe("difficulté (S51)", async () => {
  const { withDifficulty } = await import("./difficulty.ts");
  const { machineAccess } = await import("./unlock.ts");
  const req = { item: "energy", ratePerMin: 0, energyMFps: 50, criterion: "machines", tiers: false } as const;
  const usesMachine = (diff: "normal" | "hard", m: string) => solve(data, withDifficulty(data, { unlocked }, diff), req as never).steps.some((s) => s.machine === m);

  it("en Hard, Wind Turbine1 et Hand Crank ne sont plus proposés, et pas « à débloquer »", () => {
    const p = withDifficulty(data, { unlocked }, "hard");
    for (const m of ["wind-turbine1", "hand-crank"]) {
      const a = machineAccess(data, p, m);
      expect(a.available).toBe(false);
      if (!a.available) expect([a.blocked, a.missingNodes]).toEqual([[m === "hand-crank" ? "hand-crank" : "wind-turbine-1"], []]);
    }
    expect(machineAccess(data, p, "wind-turbine2").available).toBe(true); // seules les recherches citées
  });

  it("le plan d'énergie suit la difficulté", () => {
    expect(usesMachine("hard", "hand-crank") || usesMachine("hard", "wind-turbine1")).toBe(false);
  });

  it("« Tout débloquer » : tout en Normal, sans les recherches interdites en Hard, sans case orpheline", async () => {
    const { unlockableNodes } = await import("./difficulty.ts");
    const { inconsistentNodes } = await import("./unlock.ts");
    const normal = unlockableNodes(data, [], "normal");
    for (const n of data.nodes.values()) if (!n.isRoot && !n.startUnlocked) expect(normal.has(n.id)).toBe(true);
    const hard = unlockableNodes(data, [], "hard");
    for (const id of ["hand-crank", "wind-turbine-1", "geothermal-plant", "solar-panel-2"]) expect(hard.has(id)).toBe(false);
    expect(hard.size).toBeLessThan(normal.size);
    expect(inconsistentNodes(data, { unlocked: hard })).toEqual([]);
  });

  it("Sandbox : tout l'arbre ; Sandbox+ : en plus les machines à posséder", () => {
    const none = { unlocked: new Set<string>() };
    expect(machineAccess(data, withDifficulty(data, none, "sandbox"), "wind-turbine1").available).toBe(true);
    expect(machineAccess(data, withDifficulty(data, none, "sandbox"), TREE_SCRUBBER).available).toBe(false);
    expect(machineAccess(data, withDifficulty(data, none, "sandbox_plus"), TREE_SCRUBBER).available).toBe(true);
  });
});
