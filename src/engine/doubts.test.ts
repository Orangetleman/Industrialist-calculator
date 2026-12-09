// Doutes décrits en entier (2026-12-09) : chaque valeur à vérifier que le site affiche dit ce qu'on sait, ce qui
// manque et quoi relever en jeu, en français et en anglais, sans trou ni texte resté en français.
import { afterAll, describe, expect, it } from "vitest";
import energyJson from "../../data/energy.json";
import interfacesJson from "../../data/interfaces.json";
import itemsJson from "../../data/items.json";
import machinesJson from "../../data/machines.json";
import mineshaftJson from "../../data/mineshaft.json";
import modularJson from "../../data/modular.json";
import overridesJson from "../../data/overrides.json";
import recipesJson from "../../data/recipes.json";
import researchJson from "../../data/research.json";
import { buildGameData, type RawFiles } from "./data.ts";
import type { OverridesFile, VerifyFlag } from "./types.ts";
import { setLang } from "../i18n/i18n.ts";
import { txt } from "../ui/engine-text.ts";

const files = { items: itemsJson, machines: machinesJson, recipes: recipesJson, research: researchJson, energy: energyJson, interfaces: interfacesJson, modular: modularJson, mineshaft: mineshaftJson } as unknown as RawFiles;
const { data } = buildGameData(files, [overridesJson as unknown as OverridesFile]);
const flags: { who: string; f: VerifyFlag }[] = [
  ...[...data.recipes.values()].flatMap((r) => r.verify.map((f) => ({ who: `recette ${r.id}`, f }))),
  ...[...data.machines.values()].flatMap((m) => m.verify.map((f) => ({ who: `machine ${m.id}`, f }))),
];

afterAll(() => setLang("fr"));

describe("doutes décrits en entier", () => {
  it("il y a des doutes, et chacun a sa description", () => {
    expect(flags.length).toBeGreaterThan(30);
    expect(flags.filter((x) => !x.f.help).map((x) => `${x.who} · ${x.f.field} · ${typeof x.f.detail === "string" ? x.f.detail : x.f.detail.code}`)).toEqual([]);
  });

  for (const lang of ["fr", "en"] as const) {
    it(`les trois parties s'écrivent en entier (${lang})`, () => {
      setLang(lang);
      for (const { who, f } of flags) {
        for (const part of ["known", "missing", "fix"] as const) {
          const s = txt(f.help![part]);
          expect(s.length, `${who} ${f.field} ${part}`).toBeGreaterThan(20);
          expect(s, `${who} ${f.field} ${part}`).not.toMatch(/\{\w+\}|undefined|NaN/);
          if (lang === "en") expect(s, `${who} ${f.field} ${part}`).not.toMatch(/[àâçéèêîôûœ]| (?:le|la|les|des|du|une) /);
        }
        expect(txt(f.help!.fix), `${who} ${f.field}`).toMatch(lang === "fr" ? /Envoyer une remarque|Valeur relevée en jeu/ : /Send feedback|Value read in game/);
      }
    });
  }

  it("exemples : machine sans recherche, plage de pollution, Mineshaft Drill", () => {
    setLang("fr");
    const press = data.machines.get("industrial-press")!.verify.find((f) => f.field === "unlockedBy")!;
    expect(txt(press.help!.known)).toContain("édition limitée");
    const foundry = data.machines.get("foundry")!.verify.find((f) => f.field === "pollutionPerHour")!;
    expect(txt(foundry.help!.known)).toContain("de 0,05 à 0,29 %/h");
    const msd = [...data.recipes.values()].find((r) => r.machine === "mineshaft-drill")!;
    expect(txt(msd.verify.find((f) => f.field === "durationS")!.help!.missing)).toContain("12 s");
  });
});
