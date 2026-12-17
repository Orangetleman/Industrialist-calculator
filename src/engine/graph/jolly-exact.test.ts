// Retour de Jolly (2026-12-13) : « it doesn't go exactly with the flow chart » — son graphe utilise des Iron Drill pour le
// fer, l'Usine passait au Rock et aux broyeurs du Mineshaft Drill. Son vrai fichier (src/ui/fixtures/jolly-352-coal-save.json)
// doit donner un plan tel quel : mêmes recettes, mêmes machines, même partage entre deux recettes d'un même objet.

import { describe, expect, it } from "vitest";
import energyJson from "../../../data/energy.json";
import interfacesJson from "../../../data/interfaces.json";
import itemsJson from "../../../data/items.json";
import machinesJson from "../../../data/machines.json";
import mineshaftJson from "../../../data/mineshaft.json";
import modularJson from "../../../data/modular.json";
import overridesJson from "../../../data/overrides.json";
import mapJson from "../../../data/pollywrath-map.json";
import recipesJson from "../../../data/recipes.json";
import researchJson from "../../../data/research.json";
import save from "../../ui/fixtures/jolly-352-coal-save.json";
import { buildGameData, type RawFiles } from "../data.ts";
import type { MineshaftFile } from "../mineshaft.ts";
import { farmRates } from "../modular-calc.ts";
import type { ModularFile } from "../modular.ts";
import { exactFromGraph, pollywrathToGraph, solveFromGraph, type PollywrathMapFile } from "./index.ts";

const MINESHAFT = mineshaftJson as unknown as MineshaftFile;
const files = { items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson, interfaces: interfacesJson, modular: modularJson, mineshaft: MINESHAFT } as unknown as RawFiles;
const { data } = buildGameData(files, [overridesJson as never]);
const world = { pollutionPct: 2 };
const imp = pollywrathToGraph(save, data, mapJson as unknown as PollywrathMapFile, { world, mineshaft: MINESHAFT, farm: farmRates(modularJson as unknown as ModularFile) })!;
const player = { unlocked: new Set(imp.data.nodes.keys()), pollutionPct: 2 };
const byRecipe = (steps: readonly { recipeId: string; machinesExact: number }[]) => {
  const m = new Map<string, number>();
  for (const s of steps) m.set(s.recipeId, (m.get(s.recipeId) ?? 0) + s.machinesExact);
  return m;
};

describe("graphe de Jolly (vrai fichier) : le plan le suit tel quel", () => {
  it("s'importe entier", () => {
    expect(imp.graph.nodes).toHaveLength(18);
    expect(imp.unknown).toEqual([]);
    expect(imp.droppedEdges).toBe(0);
  });

  it("mêmes recettes et mêmes machines que son graphe, Iron Drill compris", () => {
    const plan = exactFromGraph(imp.data, player, imp.graph, { criterion: "area" }, "coal")!;
    // Son graphe date de la 1.0 : depuis la 1.1 un Vaporizer donne 24 Argon/s au lieu de 90, le sien n'en fait plus assez. Rien d'autre ne manque.
    expect(plan.unresolved.map((u) => u.item)).toEqual(["argon"]);
    expect(plan.target.ratePerMin / 60).toBeCloseTo(351.98, 1);
    const want = new Map<string, number>();
    for (const n of imp.graph.nodes) want.set(n.recipeId, (want.get(n.recipeId) ?? 0) + n.machines);
    const got = byRecipe(plan.steps);
    expect([...got.keys()].sort()).toEqual([...want.keys()].sort());
    for (const [r, x] of want) expect(got.get(r)).toBeCloseTo(x, 6);
    expect(got.get("iron_drill_01")).toBeCloseTo(31.8, 6);
    // Deux recettes pour l'acier, dans ses proportions.
    expect(got.get("blast_furnace_09")).toBeCloseTo(0.749, 3);
    expect(got.get("blast_furnace_MK2_04")).toBeCloseTo(1, 6);
  });

  it("« Recalculer » reste une optimisation : il peut changer les proportions", () => {
    const msd = imp.graph.nodes.find((n) => n.recipeId.startsWith("mineshaft_drill"))!;
    const r = solveFromGraph(imp.data, player, { ...imp.graph, target: { node: msd.id, item: "coal" }, rate: 351.98 * 60 }, { criterion: "area" });
    expect(r.plan!.steps.some((s) => s.recipeId === "iron_drill_01")).toBe(true);
  });
});
