// Pincement (MB2, PLAN-MOBILE.md) : calcul pur entre deux positions de deux doigts.
import { describe, expect, it } from "vitest";
import { coversView, paintedArea, pinchStep, slideMatrix } from "./canvas.ts";

describe("pinchStep", () => {
  it("écarter les doigts agrandit, le centre ne bouge pas", () => {
    expect(pinchStep({ x: 90, y: 50 }, { x: 110, y: 50 }, { x: 80, y: 50 }, { x: 120, y: 50 })).toEqual({ factor: 2, from: { x: 100, y: 50 }, dx: 0, dy: 0 });
  });
  it("deux doigts déplacés ensemble : pas de zoom, le dessin suit", () => {
    expect(pinchStep({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 7 }, { x: 15, y: 7 })).toEqual({ factor: 1, from: { x: 5, y: 0 }, dx: 5, dy: 7 });
  });
  it("doigts au même point : facteur 1, jamais infini ni nul", () => {
    const p = { x: 3, y: 3 };
    expect(pinchStep(p, p, { x: 0, y: 0 }, { x: 9, y: 0 }).factor).toBe(1);
    expect(pinchStep({ x: 0, y: 0 }, { x: 9, y: 0 }, p, p).factor).toBe(1);
  });
});

// Pendant un geste, le dessin déjà peint est glissé au lieu d'être redessiné (lag au téléphone, 2026-12-17).
describe("dessin peint avec sa marge", () => {
  const view = { x: 100, y: 50, w: 400, h: 200 };
  const content = { x: 0, y: 0, w: 5000, h: 3000 };
  const { box, mx, my } = paintedArea(view, 801, 401);
  const k = 801 / 400;

  it("une demi-largeur de marge de chaque côté, en pixels entiers", () => {
    expect([mx, my]).toEqual([401, 201]);
    expect(box.x).toBeCloseTo(100 - 401 / k);
    expect(box.w * k).toBeCloseTo(801 + 2 * 401);
  });
  it("sans bouger, aucune transformation", () => {
    const m = slideMatrix(box, k, mx, my, view, 801);
    expect(m.x).toBeCloseTo(0);
    expect(m.y).toBeCloseTo(0);
    expect(m.s).toBeCloseTo(1);
  });
  it("un point du contenu tombe au même endroit qu'un dessin repeint à la nouvelle vue", () => {
    const next = { x: 130, y: 70, w: 250, h: 125 };
    const m = slideMatrix(box, k, mx, my, next, 801);
    const pt = { x: 200, y: 90 };
    expect(-mx + m.x + m.s * (pt.x - box.x) * k).toBeCloseTo(((pt.x - next.x) * 801) / 250);
    expect(-my + m.y + m.s * (pt.y - box.y) * k).toBeCloseTo(((pt.y - next.y) * 801) / 250);
  });
  it("suffit tant que la marge n'est pas dépassée", () => {
    expect(coversView(box, { ...view, x: 290 }, content, 1)).toBe(true);
    expect(coversView(box, { ...view, x: 310 }, content, 1)).toBe(false);
  });
  it("le vide autour du contenu n'a pas à être peint", () => {
    expect(coversView(box, { ...view, x: -600, w: 700 }, content, 1)).toBe(true);
    expect(coversView(box, { ...view, x: -2000 }, content, 1)).toBe(true);
  });
  it("trop agrandi (flou) ou trop réduit : repeint", () => {
    expect(coversView(box, view, content, 0.3)).toBe(false);
    expect(coversView(box, view, content, 5)).toBe(false);
  });
});
