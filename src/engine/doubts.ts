// Doutes décrits en entier (2026-12-09, demande de l'utilisateur) : chaque valeur à vérifier dit ce qu'on sait
// (valeurs et sources), ce qui manque et quoi relever en jeu, pour que n'importe qui puisse la régler.
// Textes : src/i18n/vues/doutes.*.ts (clés « eng.doubt.<famille>.known|missing|fix ») ; fiches : data/a-verifier.md.
// Ici, les doutes venus des données (générés par scripts/build-data.ts et build-extension.ts) reçoivent leur
// description selon leur famille ; les calculs qui créent leurs propres doutes (Mineshaft Drill, moteur diesel,
// ferme, Tree Scrubber, Coal Power Plant) la posent eux-mêmes avec doubtHelp(). Pur, sans DOM.

import { msg, type MessageCode, type MessageValue } from "./message.ts";
import type { GameData } from "./data.ts";
import type { DoubtHelp, VerifyFlag } from "./types.ts";

/** Où envoyer le relevé : dans le champ « Valeur relevée en jeu » (valeur corrigeable sur place) ou par une remarque. */
export type DoubtSend = "value" | "remark";

/** Les trois parties d'un doute de la famille `fam` ; `known` : autre famille pour « ce qu'on sait » (variante). */
export function doubtHelp(fam: string, vals: Record<string, MessageValue> = {}, opts: { send?: DoubtSend; known?: string } = {}): DoubtHelp {
  const v = { ...vals, send: msg(`doubt.send.${opts.send ?? "remark"}` as MessageCode) };
  const part = (f: string, p: string) => msg(`doubt.${f}.${p}` as MessageCode, v);
  return { known: part(opts.known ?? fam, "known"), missing: part(fam, "missing"), fix: part(fam, "fix") };
}

/** Plage de pollution donnée par le wiki (borne basse, borne haute) et celle retenue : la description du doute. */
export function pollutionRangeHelp(machine: string, range: [number, number], kept: number): DoubtHelp {
  return doubtHelp("pollRange", { m: machine, lo: Math.min(...range), hi: Math.max(...range), p: kept }, { send: "value" });
}

const note = (f: VerifyFlag): string => (typeof f.detail === "string" ? f.detail : "");

/** Pose la description des doutes des données qui n'en ont pas encore (recettes et machines). */
export function describeDoubts(data: Pick<GameData, "items" | "machines" | "recipes">): void {
  const mName = (id: string) => data.machines.get(id)?.name ?? id;
  const iName = (id: string) => data.items.get(id)?.name ?? id;
  for (const m of data.machines.values()) {
    for (const f of m.verify) {
      if (f.help) continue;
      if (f.field === "unlockedBy" && f.reason === "manquant") {
        const base = m.variantOf ? msg("doubt.variant", { b: mName(m.variantOf) }) : undefined;
        f.help = doubtHelp("unlock", { m: m.name, base }, { known: m.limited ? "unlockLimited" : "unlock" });
      } else if (f.field === "pollutionPerHour" && f.reason === "variable") f.help = doubtHelp("pollRecipes", { m: m.name });
    }
  }
  for (const r of data.recipes.values()) {
    const m = mName(r.machine);
    for (const f of r.verify) {
      if (f.help) continue;
      const side = /^(inputs|outputs)\.(.+)$/.exec(f.field);
      if (f.mode === "world_pollution") f.help = doubtHelp("asuResidue");
      else if (f.mode === "steam_temperature") f.help = doubtHelp("steamTime", { m, s: r.durationS ?? "—" });
      else if (f.field === "pollutionPerHour" && r.machine === "gas-turbine-generator") f.help = doubtHelp("gasTurbine");
      else if (f.field === "coolant" || r.machine === "gas-cryogenic-plant") f.help = doubtHelp("coolant", { m });
      else if (f.field === "energyMFps" && (r.machine === "gas-compressor" || r.machine === "turbo-expander")) f.help = doubtHelp("gasTemp", { m });
      else if (f.mode === "maxwell") f.help = doubtHelp("maxwell", { m }, { send: "value" });
      else if (f.mode === "semi-random") f.help = doubtHelp("semiRandom", { m, item: iName(Object.keys(r.outputs)[0] ?? "") }, { send: "value" });
      else if (side?.[1] === "inputs" && f.reason === "non-sourcé" && note(f).includes("deux fois")) {
        f.help = doubtHelp("twice", { m, item: iName(side[2]!), n: r.inputs[side[2]!] ?? "—" }, { send: "value" });
      } else if (f.field === "outputs.oak-log" && f.reason === "approximatif") f.help = doubtHelp("treeLogs", {}, { send: "value" });
      else if (f.field === "durationS" && f.reason === "approximatif" && r.machine === "tree") f.help = doubtHelp("treeGrowth");
      else if (f.field === "energyMFps" && r.machine === "firebox") {
        const t = /around\s+([\d.]+)/.exec(note(f));
        if (t) f.help = doubtHelp("firebox", { t: Number(t[1]) });
      } else if (f.field === "energyMFps" && r.machine === "gas-burner") {
        const p = /([\d.]+)\s*à\s*([\d.]+)\s*MMF/.exec(note(f));
        if (p) f.help = doubtHelp("gasBurner", { lo: Number(p[1]), hi: Number(p[2]) });
      }
    }
  }
}
