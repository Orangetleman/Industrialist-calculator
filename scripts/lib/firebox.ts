// Industrial Firebox : depuis le 2026-12-16, le module du wiki n'écrit plus que les recettes au Coke Fuel. Sa page garde
// l'énergie de chaque combustible (« Fuel Energies ») et celle que demande chaque recette : les autres combustibles s'en
// déduisent. Les recettes gardent leurs anciens numéros (plans et liens enregistrés).

import type { LuaValue } from "./lua-literal.ts";

type Io = { item: string; amount: number };
type Raw = { id: string; time: number; mamyflux: string; inputs: Io[]; outputs: Io[] };

/** Combustibles dans l'ordre des anciens numéros. */
const FUELS = ["Coke Fuel", "Coal", "Planks", "Oak Log"];
/** Ce que la recette traite, dans l'ordre des anciens numéros (quatre combustibles chacun). */
const FEEDS = ["Liquid Sulfur", "Boric Acid", "Water", "Filtered Water", "Distilled Water", "Concentrated Salt Solution"];
const round = (x: number) => Math.round(x * 1e4) / 1e4;

export function fuelEnergies(page: string): Map<string, number> {
  const table = /Fuel Energies([\s\S]*?)\|\}/.exec(page)?.[1] ?? "";
  return new Map([...table.matchAll(/\|\s*\[\[([^\]|]+)\]\]\s*\n?\|\|?\s*([\d.]+)k/g)].map((m) => [m[1]!.trim(), Number(m[2]) * 1000]));
}

/** Recettes complètes, ou null si le module ou la page ne se lisent plus comme prévu (le module est alors gardé tel quel). */
export function expandFirebox(table: LuaValue[], page: string): LuaValue[] | null {
  const energy = fuelEnergies(page);
  if (FUELS.some((f) => !energy.get(f))) return null;
  const out: Raw[] = [];
  for (const r of table as unknown as Raw[]) {
    const fuel = r.inputs.find((i) => FUELS.includes(i.item));
    const feed = r.inputs.find((i) => !FUELS.includes(i.item));
    if (!fuel || !feed) return null;
    if (r.outputs.some((o) => o.item === "Sodium Carbonate")) {
      // Une bûche à la fois (« 1 fuel/s »), comme avant.
      const one = (xs: Io[]) => xs.map((i) => ({ item: i.item, amount: round(i.amount / fuel.amount) }));
      out.push({ ...r, id: "industrial_firebox_25", time: round(r.time / fuel.amount), inputs: one(r.inputs), outputs: one(r.outputs) });
      continue;
    }
    const k = FEEDS.indexOf(feed.item);
    if (k < 0 || fuel.item !== "Coke Fuel") return null;
    const need = fuel.amount * energy.get("Coke Fuel")!;
    FUELS.forEach((f, i) => {
      const amount = round(need / energy.get(f)!);
      // Au plus un combustible par seconde, et une recette par seconde (page Industrial Firebox).
      out.push({ ...r, id: `industrial_firebox_${String(1 + 4 * k + i).padStart(2, "0")}`, time: Math.max(1, amount), inputs: [feed, { item: f, amount }] });
    });
  }
  return out as unknown as LuaValue[];
}
