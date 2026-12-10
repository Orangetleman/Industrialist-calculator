// Machines qui détruisent seules ce qui bouche leurs sorties : rien à brancher sur une sortie inutile, et un surplus ne
// les arrête pas. Seulement celles qu'une source donne sans condition (data/a-verifier.md, VID-01). Pur, sans DOM.

/**
 * Machine → produits qu'elle ne détruit pas. Mineshaft Drill et Electrolysis Plant : « one of the very few machines that
 * void clogged outputs » (Miraheze) ; Air Separation Unit : « voids clogged outputs (excluding its Residue output) ».
 */
const VOIDING = new Map<string, readonly string[]>([
  ["mineshaft-drill", []],
  ["electrolysis-plant", []],
  ["air-separation-unit", ["residue"]],
]);
export const voidsOutput = (machine: string, item: string): boolean => VOIDING.get(machine)?.includes(item) === false;

/**
 * Ne s'arrête pas quand ses gaz sont pleins (VID-04) : chaque machine posée consomme en continu, et sort tout son
 * Residue, sauf si le joueur bride la sortie Residue.
 */
export const alwaysOn = (machine: string): boolean => machine === "air-separation-unit";

type VoidStep = { key: string; machine: string; item: string; demandPerMin: number; byproducts: { item: string; perMin: number }[] };
export type VoidPlan = { steps: VoidStep[]; edges: { from: string; item: string; perMin: number }[]; surplus?: { item: string; perMin: number }[] };

/** Ce qu'une étape produit d'un objet et qu'aucune liaison n'emporte (/min). */
function left(plan: VoidPlan, s: VoidStep, item: string): number {
  const made = (s.item === item ? s.demandPerMin : 0) + s.byproducts.reduce((t, b) => t + (b.item === item ? b.perMin : 0), 0);
  return Math.max(0, made - plan.edges.reduce((t, e) => t + (e.from === s.key && e.item === item ? e.perMin : 0), 0));
}

/** Part du surplus d'un objet que les machines détruisent elles-mêmes (/min). */
export function voidedPerMin(plan: VoidPlan, item: string): number {
  const extra = plan.surplus?.find((x) => x.item === item)?.perMin ?? 0;
  return Math.min(extra, plan.steps.reduce((t, s) => t + (voidsOutput(s.machine, item) ? left(plan, s, item) : 0), 0));
}

/** Ce sous-produit de l'étape n'est-il qu'un surplus que sa machine détruit (ni objectif, ni vente) ? */
export function isVoided(plan: VoidPlan, s: VoidStep, item: string): boolean {
  if (!voidsOutput(s.machine, item) || item === s.item) return false;
  const extra = plan.surplus?.find((x) => x.item === item)?.perMin ?? 0;
  const all = plan.steps.reduce((t, x) => t + left(plan, x, item), 0);
  return extra > 0 && all <= extra + 1e-6 * Math.max(1, extra);
}

/** Sous-produits de l'étape que rien n'utilise et que sa machine détruit en entier : aucun tuyau à poser. */
export const voidedOutputs = (plan: VoidPlan, s: VoidStep): string[] =>
  s.byproducts.filter((b) => isVoided(plan, s, b.item) && !plan.edges.some((e) => e.from === s.key && e.item === b.item && e.perMin > 1e-9)).map((b) => b.item);
