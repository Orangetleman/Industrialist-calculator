import { describe, expect, it } from "vitest";
import { expandFirebox, fuelEnergies } from "./firebox.ts";

const page = `{| class="wikitable"
|+Fuel Energies
!Material
!Energy
|-
|[[Coke Fuel]]
|600k
|-
|[[Coal]]
|30k
|-
|[[Oak Log]]
|16k
|-
|[[Planks]]
|9k
|}`;
const r = (id: string, time: number, inputs: [string, number][], outputs: [string, number][]) => ({
  id, time, mamyflux: "0MF",
  inputs: inputs.map(([item, amount]) => ({ item, amount })),
  outputs: outputs.map(([item, amount]) => ({ item, amount })),
});

describe("Industrial Firebox (module du wiki raccourci le 2026-12-16)", () => {
  it("lit l'énergie des combustibles", () => {
    expect(Object.fromEntries(fuelEnergies(page))).toEqual({ "Coke Fuel": 600_000, Coal: 30_000, "Oak Log": 16_000, Planks: 9_000 });
  });

  it("rend les quatre combustibles, sous leurs anciens numéros", () => {
    const out = expandFirebox([r("industrial_firebox_02", 1.5, [["Boric Acid", 2], ["Coke Fuel", 1.5]], [["Boron", 1]])] as never, page) as unknown as ReturnType<typeof r>[];
    expect(out.map((x) => [x.id, x.time, x.inputs[1]!.item, x.inputs[1]!.amount])).toEqual([
      ["industrial_firebox_05", 1.5, "Coke Fuel", 1.5],
      ["industrial_firebox_06", 30, "Coal", 30],
      ["industrial_firebox_07", 100, "Planks", 100],
      ["industrial_firebox_08", 56.25, "Oak Log", 56.25],
    ]);
  });

  it("ramène le Sodium Carbonate à une bûche, et renonce si la page change", () => {
    const soda = r("industrial_firebox_07", 18.75, [["Oak Log", 18.75], ["Water", 12]], [["Sodium Carbonate", 300], ["Water", 12]]);
    expect(expandFirebox([soda] as never, page)).toEqual([r("industrial_firebox_25", 1, [["Oak Log", 1], ["Water", 0.64]], [["Sodium Carbonate", 16], ["Water", 0.64]])]);
    expect(expandFirebox([soda] as never, "")).toBeNull();
  });
});
