// Moteur diesel (S18) : relevés de configuration gardés dans ce navigateur, choix de la
// configuration pour un plan (carburant, critère ou configuration imposée), et ses contrôles
// dans la barre du bas du schéma. Fonctions pures pour le HTML.

import { esc, fmt } from "./format.ts";
import { getItem, setItem } from "./profile-store.ts";
import { t } from "../i18n/i18n.ts";
import { DIESEL_FUELS, dieselFuelName, dieselLitersPerMMF, dieselPick, parseDieselReading, type DieselConfig, type DieselPickMode, type DieselReading } from "../engine/modular-calc.ts";
import { controllerPanel } from "./assembly-view.ts";
import { say } from "./engine-text.ts";

const KEY = "ind-calc:v1:diesel";

export function loadDieselReadings(): DieselReading[] {
  try {
    const raw = JSON.parse(getItem(KEY) || "null") as { diesel?: unknown } | null;
    return Array.isArray(raw?.diesel) ? raw!.diesel.map(parseDieselReading).filter((r): r is DieselReading => !!r) : [];
  } catch {
    return [];
  }
}

export function saveDieselReadings(list: DieselReading[]): void {
  try {
    setItem(KEY, JSON.stringify({ diesel: list }));
  } catch {
    // stockage indisponible : le relevé vaut pour la session
  }
}

/** Choix du moteur pour un plan : carburant, critère, configuration imposée (null : selon le critère). */
export type DieselChoice = { fuel: string; mode: DieselPickMode; config: string | null };
/** Par défaut, le moteur 32 cylindres, rapport 14, accélérateur 59 % (Miraheze ; retour d'un joueur, ENR-01). */
export const DEFAULT_DIESEL: DieselChoice = { fuel: "refined-diesel", mode: "carburant", config: "moteur:32cyl-af14-t59" };

export function cleanDieselChoice(x: unknown): DieselChoice | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  return {
    fuel: typeof o.fuel === "string" && (DIESEL_FUELS as readonly string[]).includes(o.fuel) ? o.fuel : DEFAULT_DIESEL.fuel,
    mode: o.mode === "place" || o.mode === "puissance" ? o.mode : "carburant",
    config: typeof o.config === "string" ? o.config : null,
  };
}

export type DieselMeasures = { area: (c: DieselConfig) => number | null };

/** Id de la recette du moteur à garder pour ce plan ; « aucun » si aucun moteur relevé avec ce carburant. */
export function dieselRecipeFor(configs: DieselConfig[], choice: DieselChoice, m: DieselMeasures): string {
  return dieselPick(configs, choice.fuel, choice.mode, choice.config, m.area)?.id ?? "aucun";
}

/** Contrôles de la barre du bas pour un bloc de moteurs diesel : carburant, critère, configuration, réglages. */
export function renderDieselHud(configs: DieselConfig[], choice: DieselChoice, current: DieselConfig | null): string {
  const fuels = DIESEL_FUELS.map((f) => {
    const n = configs.filter((c) => c.fuel === f).length;
    return `<option value="${f}"${f === choice.fuel ? " selected" : ""}${n ? "" : " disabled"}>${esc(dieselFuelName(f))}${n ? (f === "refined-diesel" ? "" : t("dsl.recorded", { n })) : t("dsl.toRecord")}</option>`;
  }).join("");
  const modes: DieselPickMode[] = ["carburant", "place", "puissance"];
  const radios = modes.map((m) => `<label><input type="radio" name="dsl-mode" data-dsl-mode="${m}"${!choice.config && choice.mode === m ? " checked" : ""}> ${t(`dsl.mode.${m}`)}</label>`).join(" ");
  const opts = configs
    .filter((c) => c.fuel === choice.fuel)
    .map((c) => `<option value="${esc(c.id)}"${choice.config === c.id ? " selected" : ""}>${esc(say(c.label))} · ${esc(fmt(dieselLitersPerMMF(c), 3))} L/MMF</option>`)
    .join("");
  const panel = current ? controllerPanel(current.airFuel, current.throttle, current.throttleAssumed) : "";
  return `<span class="mset dsl">${t("dsl.fuel")} <select data-dsl-fuel aria-label="${esc(t("dsl.fuel.aria"))}">${fuels}</select> ${t("dsl.pick")} ${radios} <select data-dsl-config aria-label="${esc(t("dsl.config.aria"))}"><option value="">${t("dsl.config.or")}</option>${opts}</select></span>${panel}`;
}
