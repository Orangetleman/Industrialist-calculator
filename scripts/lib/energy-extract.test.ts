import { describe, expect, it } from "vitest";
import { parseGasTurbines } from "./energy-extract.ts";

/** Tableau de la page Gas Turbine (Miraheze, rév. 46410), tel quel. */
const PAGE = `==Blades/Combustion Chamber/Compressor/Air Intake2 Ratios==
<center>
{| class="wikitable sortable"
! Fuel
! Rate/s
! Blades : Combustion Chamber : Compressor : Air Intake2
! Power Production
! Power Production (with [[Machine Oil]])
! [[Machine Oil]] consumption
|-
| [[Methane]]
| 360L/s
| {{Ratio|3|3|3|7}}
| {{HVPower|55.2MMF/s}}
| {{HVPower|77.3MMF/s}}
| 1.105L/s
|-
| [[Methane]]
| 360L/s
| {{Ratio|4|3|4|9}}
| {{HVPower|62.3MMF/s}}
| {{HVPower|87.3MMF/s}}
| 1.247L/s
|}
</center>`;

describe("Gas Turbine (1.1)", () => {
  it("lit les deux montages mesurés, avec et sans Machine Oil", () => {
    expect(parseGasTurbines(PAGE)).toEqual([
      { fuel: "Methane", fuelLps: 360, blades: 3, chambers: 3, compressors: 3, intakes: 7, mfps: 55.2e6, oilMfps: 77.3e6, oilLps: 1.105 },
      { fuel: "Methane", fuelLps: 360, blades: 4, chambers: 3, compressors: 4, intakes: 9, mfps: 62.3e6, oilMfps: 87.3e6, oilLps: 1.247 },
    ]);
  });
  it("tableau absent ou ligne illisible : rien d'inventé", () => {
    expect(parseGasTurbines("==Autre chose==")).toEqual([]);
    expect(parseGasTurbines(PAGE.replace("360L/s\n| {{Ratio|3|3|3|7}}", "?\n| {{Ratio|3|3|3|7}}"))).toHaveLength(1);
  });
});
