// Objets courants avec les priorités par défaut du site (place d'abord), tout débloqué, Mineshaft Drill compris.
// Retours de Jolly (Discord, 2026-12-13) : il passe en revue Gearbox, beaucoup de Coal, Crankshaft. Chaque cas garde
// le total en cases au sol, machines entières, mesuré au lot 1 (retours/2026-12-13/DIAGNOSTIC.md) : un changement du
// solveur ne doit jamais le faire monter sans qu'on le voie.
import { describe, expect, it } from "vitest";
import energyJson from "../../data/energy.json";
import itemsJson from "../../data/items.json";
import machinesJson from "../../data/machines.json";
import mineshaftJson from "../../data/mineshaft.json";
import overridesJson from "../../data/overrides.json";
import recipesJson from "../../data/recipes.json";
import researchJson from "../../data/research.json";
import { buildGameData, type RawFiles } from "./data.ts";
import type { MineshaftFile } from "./mineshaft.ts";
import { solve, type Plan } from "./solve.ts";
import type { OverridesFile } from "./types.ts";

const base = { items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson } as unknown as RawFiles;
const { data } = buildGameData({ ...base, mineshaft: mineshaftJson as unknown as MineshaftFile }, [overridesJson as unknown as OverridesFile]);
const all = { unlocked: new Set(data.nodes.keys()), pollutionPct: 0 };
/** Priorités par défaut de l'objectif « un objet » (src/ui/state.ts). */
const THEN = ["machines", "energy", "cost", "pollution", "raw", "steps"] as const;
const plan = (item: string, perSec: number): Plan => solve(data, all, { item, ratePerMin: perSec * 60, criterion: "area", then: [...THEN], tiers: false });
const recipes = (p: Plan) => new Set(p.steps.map((s) => s.recipeId));

describe("objets courants (priorités par défaut)", () => {
  it("Coal 352/s : Hydrochloric Acid par électrolyse, pas par Table Salt et Sulfuric Acid", () => {
    const p = plan("coal", 352);
    expect(p.status).toBe("ok");
    expect(recipes(p).has("chemical_reactor_11")).toBe(false);
    // Avant : 8 060 cases au sol (voie de l'acide sulfurique). L'électrolyse forcée en fait 7 548.
    expect(p.totals.footprint).toBeLessThanOrEqual(7548);
  });

  // Retour de Jolly (Discord, 2026-12-16) : à 176/s le site gardait Sulfuric Acid + Table Salt (4 424 cases au sol).
  it("Coal 176/s : l'électrolyse, plus petite, est trouvée sans la forcer", () => {
    const p = plan("coal", 176);
    expect(p.status).toBe("ok");
    expect(recipes(p).has("chemical_reactor_11")).toBe(false);
    expect(p.totals.footprint).toBeLessThanOrEqual(4220);
  });

  // L'Argon du Chemical Plant vient de l'Air Separation Unit : le plan calculé d'abord sans elle abandonnait les
  // Mineshaft Drill pour des centaines de Coal Drill.
  it("Coal : Hydrochloric Acid du Chemical Plant, imposé ou permis par l'option « à vérifier »", () => {
    const req = { item: "coal", criterion: "area" as const, then: [...THEN], tiers: false };
    const forced = solve(data, all, { ...req, ratePerMin: 176 * 60, forced: { "hydrochloric-acid": "chemical_plant_15" } });
    expect(recipes(forced).has("chemical_plant_15")).toBe(true);
    expect(recipes(forced).has("coal_drill_01")).toBe(false);
    expect(forced.totals.footprint).toBeLessThanOrEqual(4316);
    const free = solve(data, all, { ...req, ratePerMin: 352 * 60, useUnverified: true });
    expect(recipes(free).has("chemical_plant_15")).toBe(true);
    expect(free.totals.footprint).toBeLessThanOrEqual(7080);
  });

  // Totaux mesurés le 2026-12-13 avant la correction (cases au sol, machines entières) : plafonds.
  // Gearbox relevé le 2026-12-17 avec la 1.1 : mêmes recettes à 1/s, mais l'Oxidation Plant prend 16 × 12 cases au lieu de
  // 8 × 6 (avant : 3 772 et 28 379) ; les anciennes recettes imposées à 10/s en feraient 40 200.
  const cases: [string, number, number][] = [
    ["gearbox", 1, 4090],
    ["gearbox", 10, 30494],
    ["crankshaft", 1, 2084],
    ["crankshaft", 10, 15517],
    ["coal", 50, 2400],
    ["coal", 1000, 20232],
  ];
  for (const [item, perSec, before] of cases)
    it(`${item} ${perSec}/s : pas plus de place qu'avant (${before} cases)`, () => {
      const p = plan(item, perSec);
      expect(p.status).toBe("ok");
      expect(p.totals.footprint).toBeLessThanOrEqual(before);
      console.log(`${item} ${perSec}/s : ${p.totals.footprint} cases (avant ${before}), ${p.totals.machines} machines, ${p.steps.length} étapes`);
    });
});
