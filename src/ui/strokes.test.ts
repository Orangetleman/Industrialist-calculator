// Traits regroupés des dessins de l'usine (lag au téléphone, 2026-12-17).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Arrows, disc, RunGroups, Runs, roundSquare } from "./strokes.ts";

describe("Runs", () => {
  it("les demi-cases qui se suivent font un seul segment, dans n'importe quel ordre", () => {
    const r = new Runs();
    for (const x of [15, 5, 25]) {
      r.add(x, 5, x + 5, 5);
      r.add(x, 5, x - 5, 5);
    }
    expect(r.d()).toBe("M0 5H30");
  });
  it("un trou coupe le segment, un coude donne un trait dans chaque sens", () => {
    const r = new Runs();
    r.add(0, 5, 5, 5);
    r.add(10, 5, 15, 5);
    r.add(5, 5, 5, 10);
    expect(r.d()).toBe("M0 5H5M10 5H15M5 5V10");
  });
  it("sans trait : chemin vide", () => expect(new Runs().d()).toBe(""));
});

describe("RunGroups", () => {
  it("deux couleurs ne se mélangent jamais", () => {
    const g = new RunGroups();
    g.add("a", 0, 0, 5, 0);
    g.add("b", 5, 0, 10, 0);
    g.add("a", 10, 0, 15, 0);
    expect(g.map((k, d) => `${k}:${d} `)).toBe("a:M0 0H5M10 0H15 b:M5 0H10 ");
    expect(g.get("absent")).toBe("");
  });
});

describe("Arrows", () => {
  it("même pointe que l'ancien marqueur : 8 × 8 posé en (7, 4), demi-épaisseur par unité", () => {
    const a = new Arrows(2);
    a.add(0, 0, 100, 0);
    expect(a.svg("#fff")).toBe('<path fill="none" d="M0 0L100 0"/><path fill="#fff" stroke="none" d="M101 0L93 -4L93 4z"/>');
  });
  it("des flèches éloignées vont dans des chemins différents ; une flèche sans longueur est ignorée", () => {
    const a = new Arrows(2);
    a.add(0, 0, 10, 0);
    a.add(20, 0, 30, 0);
    a.add(5000, 0, 5010, 0);
    a.add(7, 7, 7, 7);
    expect(a.svg("#fff").match(/<path/g)).toHaveLength(4);
  });
});

it("carré arrondi et disque : chemins fermés", () => {
  expect(roundSquare(0, 0, 10, 2)).toBe("M-3 -5h6a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2z");
  expect(disc(10, 10, 3)).toBe("M7 10a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z");
});

it("styles : ni ombre filtrée sur les tuyaux, ni zone de clic peinte", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  expect(css).not.toMatch(/\.pp[^{]*\{[^}]*filter:/);
  expect(css).toMatch(/\.u-hit \{[^}]*stroke: none;[^}]*pointer-events: stroke/);
});
