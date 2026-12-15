import { describe, expect, it } from "vitest";

import { COATS, coatOf, dyed, type Coat } from "../cat/coats";
import { drawCat } from "../cat/figure";
import { newCatMind } from "../cat/mind";
import { catPoseOf } from "../cat/pose";
import { colorOf, contrast, hexOf, luminance, parseColor, toneOf, type Rgba } from "../core/color";
import { INK } from "../core/pen";
import { recordingPen } from "./pen";
import { AVERAGE_BODY as body, room, simulate, standingAt } from "./worlds";

const rgb = (color: string): Rgba => parseColor(color) ?? [0, 0, 0, 1];
const BLUE = rgb("#2563eb");
const NAVY = rgb("#111827");
const CREAM = rgb("#fde68a");

/** Brand colors of every kind: dark, light, vivid, gray. */
const BRANDS = [
  "#2563eb",
  "#16a34a",
  "#e11d48",
  "#111827",
  "#fde68a",
  "#a855f7",
  "#ffffff",
  "#000000",
  "#0d9488",
  "#f97316",
  "#808080",
  "#f4a259",
  "#26252e",
].map(rgb);

describe("tones", () => {
  it("goes to lightness, chroma and hue and back without losing the color", () => {
    for (const color of [...BRANDS, rgb("#ff0000"), rgb("#00ff00"), rgb("#0000ff")]) {
      const back = colorOf(toneOf(color));
      for (const index of [0, 1, 2] as const) expect(back[index]).toBeCloseTo(color[index], 0);
    }
    expect(toneOf(rgb("#ffffff")).light).toBeCloseTo(1, 2);
    expect(toneOf(rgb("#000000")).light).toBeCloseTo(0, 2);
    expect(toneOf(rgb("#808080")).chroma).toBeLessThan(0.001);
  });

  it("keeps a tone too vivid for the screen on the screen, at its own lightness and hue", () => {
    const vivid = colorOf({ light: 0.6, chroma: 0.5, hue: 2.5 });
    for (const index of [0, 1, 2] as const) {
      expect(vivid[index]).toBeGreaterThanOrEqual(0);
      expect(vivid[index]).toBeLessThanOrEqual(255);
    }
    expect(toneOf(vivid).light).toBeCloseTo(0.6, 1);
    expect(toneOf(vivid).hue).toBeCloseTo(2.5, 1);
    expect(toneOf(vivid).chroma).toBeLessThan(0.5);
  });

  it("writes a color as six hex digits", () => {
    expect(hexOf([37, 99, 235, 1])).toBe("#2563eb");
    expect(hexOf([0.4, 254.6, 9, 0.5])).toBe("#00ff09");
  });
});

describe("a dyed coat", () => {
  it("with no dye is the coat itself, exactly", () => {
    for (const coat of COATS) {
      expect(dyed(coat, {})).toBe(coat);
      expect(dyed(coat, { fur: undefined, marks: undefined })).toBe(coat);
      expect(coat.ink).toBeUndefined();
      expect(coat.whiskers).toBeUndefined();
    }
  });

  it("takes the fur color as given and works the rest out from it: not flat", () => {
    for (const coat of COATS) {
      for (const brand of BRANDS) {
        const own = dyed(coat, { fur: brand });
        expect(own.fur).toBe(hexOf(brand));
        expect(own.name).toBe(coat.name);
        expect(own.pattern).toBe(coat.pattern);
        // A shade for the far legs: darker than the fur wherever there is room to be.
        const light = toneOf(brand).light;
        if (light > 0.08) expect(luminance(rgb(own.shade))).toBeLessThan(luminance(brand));
        // Its pale parts: lighter than the fur wherever there is room to be.
        if (light < 0.9) expect(luminance(rgb(own.white))).toBeGreaterThan(luminance(brand));
        // An outline of its own: a dark tone, never lighter than a dark gray.
        expect(own.ink).toBeDefined();
        expect(toneOf(rgb(own.ink ?? "#fff")).light).toBeLessThanOrEqual(0.21);
        // Every color of it is one a canvas takes.
        for (const value of [own.fur, own.shade, own.marks, own.white, own.ears, own.ink]) {
          expect(value).toMatch(/^#[0-9a-f]{6}$/);
        }
      }
    }
  });

  it("keeps a hue: the shading and the pale parts of a blue coat are blue", () => {
    const own = dyed(coatOf("ginger"), { fur: BLUE });
    const hue = toneOf(BLUE).hue;
    for (const value of [own.shade, own.marks, own.white]) {
      expect(Math.abs(toneOf(rgb(value)).hue - hue)).toBeLessThan(0.35);
    }
  });

  it("draws its pattern in tones of the fur: stripes, points and patches that show on it", () => {
    for (const brand of BRANDS) {
      const tabby = dyed(coatOf("ginger"), { fur: brand });
      expect(contrast(rgb(tabby.marks), brand)).toBeGreaterThan(1.25);
      const points = dyed(coatOf("siamese"), { fur: brand });
      expect(contrast(rgb(points.marks), brand)).toBeGreaterThan(1.8);
      const calico = dyed(coatOf("calico"), { fur: brand });
      expect(contrast(rgb(calico.marks), brand)).toBeGreaterThan(1.3);
      expect(calico.patches).toBeDefined();
      expect(calico.patches).not.toBe(calico.marks);
      // A tuxedo's and a solid coat's "markings" are the fur itself.
      expect(dyed(coatOf("tuxedo"), { fur: brand }).marks).toBe(hexOf(brand));
      expect(dyed(coatOf("midnight"), { fur: brand }).marks).toBe(hexOf(brand));
    }
  });

  it("keeps eyes and nose readable on any fur", () => {
    for (const coat of COATS) {
      for (const brand of BRANDS) {
        const own = dyed(coat, { fur: brand });
        const face = rgb(own.pattern === "points" ? own.marks : own.fur);
        const muzzle = own.pattern === "tabby" || own.pattern === "tuxedo" ? rgb(own.white) : face;
        expect(contrast(rgb(own.eyes), face), `${coat.name} eyes on ${own.fur}`).toBeGreaterThan(
          1.6,
        );
        expect(contrast(rgb(own.nose), muzzle), `${coat.name} nose on ${own.fur}`).toBeGreaterThan(
          1.35,
        );
      }
    }
    // Where the coat's own eyes already show, they stay.
    expect(dyed(coatOf("midnight"), { fur: NAVY }).eyes).toBe(coatOf("midnight").eyes);
    expect(dyed(coatOf("ginger"), { fur: rgb("#f4a259") }).nose).toBe(coatOf("ginger").nose);
  });

  it("gives a dark coat light whiskers and a light coat dark ones", () => {
    expect(dyed(coatOf("ginger"), { fur: NAVY }).whiskers).toBe("#f2f2f2");
    const light = dyed(coatOf("midnight"), { fur: CREAM });
    expect(light.whiskers).toBe(light.ink);
  });

  it("the markings color recolors what the pattern draws, with or without a fur color", () => {
    const stripes = dyed(coatOf("ginger"), { marks: NAVY });
    expect(stripes.marks).toBe("#111827");
    // The rest of the coat is as it was: fur, shade, belly, outline.
    expect(stripes.fur).toBe(coatOf("ginger").fur);
    expect(stripes.shade).toBe(coatOf("ginger").shade);
    expect(stripes.white).toBe(coatOf("ginger").white);
    expect(stripes.ink).toBeUndefined();

    const both = dyed(coatOf("silver"), { fur: BLUE, marks: CREAM });
    expect(both.fur).toBe("#2563eb");
    expect(both.marks).toBe("#fde68a");

    // A tuxedo's pattern is its bib and socks; a siamese's its points; a calico's its patches.
    const tuxedo = dyed(coatOf("tuxedo"), { marks: CREAM });
    expect(tuxedo.white).toBe("#fde68a");
    expect(tuxedo.marks).toBe(coatOf("tuxedo").marks);
    expect(dyed(coatOf("siamese"), { marks: BLUE }).marks).toBe("#2563eb");
    const calico = dyed(coatOf("calico"), { marks: BLUE });
    expect(calico.marks).toBe("#2563eb");
    expect(calico.patches).not.toBe(coatOf("calico").patches);
    // A solid coat has no pattern to recolor.
    const solid = dyed(coatOf("midnight"), { marks: CREAM });
    expect(solid.marks).toBe(coatOf("midnight").marks);
    expect(solid.fur).toBe(coatOf("midnight").fur);
  });

  it("ignores how see-through a color is: fur is fur", () => {
    expect(dyed(coatOf("ginger"), { fur: [37, 99, 235, 0.3] }).fur).toBe("#2563eb");
  });

  it("is drawn in its colors, outlined in its own ink, eyes still inked dark", () => {
    const walker = standingAt(100);
    simulate(walker, room(), 1);
    const mind = newCatMind();
    const draw = (coat: Coat) => {
      const recording = recordingPen();
      drawCat(recording.pen, walker, body, coat, catPoseOf({ key: "c", walker, mind, time: 1.3 }));
      expect(recording.depth()).toBe(0);
      return recording.colors;
    };
    for (const coat of COATS) {
      const own = dyed(coat, { fur: BLUE });
      const colors = draw(own);
      expect(colors.has("#2563eb")).toBe(true);
      expect(colors.has(own.ink ?? "")).toBe(true);
      expect(colors.has(own.shade)).toBe(true);
      // Its pupils stay as dark as on any cat.
      expect(colors.has(INK)).toBe(true);
      // And the coat as it comes is still outlined in the stage's ink alone.
      expect(draw(coat).has(own.ink ?? "")).toBe(false);
    }
  });
});
