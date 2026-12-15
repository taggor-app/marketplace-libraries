import { describe, expect, it } from "vitest";

import {
  TA_LETTERS_DEPTH,
  taDropShadows,
  taLayerShares,
  taLetterLayers,
  taLettersDepth,
  taSolidLetters,
  taTextShadow,
} from "../math/letters";
import { taRotation } from "../math/pose";

const orange = { r: 240, g: 118, b: 58 };

describe("which text gets solid letters", () => {
  const text = { tone: orange, clipped: false };

  it("is a heading or a short run, not small or long text", () => {
    expect(taSolidLetters({ ...text, size: 48, count: 14 })).toBe(true);
    expect(taSolidLetters({ ...text, size: 20, count: 200 })).toBe(true);
    expect(taSolidLetters({ ...text, size: 16, count: 14 })).toBe(false);
    expect(taSolidLetters({ ...text, size: 48, count: 201 })).toBe(false);
  });
});

describe("the depth of letters", () => {
  it("follows the font size, and stops where the stack still reads as solid", () => {
    expect(taLettersDepth(24, 0)).toBeLessThan(taLettersDepth(64, 0));
    expect(taLettersDepth(400, 0)).toBe(TA_LETTERS_DEPTH);
    expect(taLettersDepth(20, 0)).toBeGreaterThanOrEqual(2);
  });

  it("takes the thickness asked for as it is, up to the most a thickness goes", () => {
    expect(taLettersDepth(80, 6)).toBe(6);
    expect(taLettersDepth(80, 120)).toBe(120);
    expect(taLettersDepth(24, 200)).toBe(200);
    expect(taLettersDepth(24, 900)).toBe(200);
  });
});

describe("the stack of shadows", () => {
  const hard = (pitch: number, yaw: number) =>
    taLetterLayers(taRotation(pitch, yaw), 12, orange, 0).at(-1) ?? { x: 0, y: 0 };

  it("leans toward the side the pose shows", () => {
    // A positive pitch shows the bottom side, a positive yaw the left side.
    expect(hard(25, 0).y).toBeGreaterThan(0);
    expect(hard(25, 0).x).toBe(0);
    expect(hard(-25, 0).y).toBeLessThan(0);
    expect(hard(0, 25).x).toBeLessThan(0);
    expect(hard(0, -25).x).toBeGreaterThan(0);
  });

  it("is nothing from the front, but for the shadow on the floor", () => {
    expect(taLetterLayers(taRotation(0, 0), 12, orange, 0)).toEqual([]);
    const soft = taLetterLayers(taRotation(0, 0), 12, orange, 1);
    expect(soft).toHaveLength(2);
    expect(soft.every((layer) => layer.blur > 0)).toBe(true);
  });

  it("stays one solid however deep: a px apart near the letters, never more than a few further back", () => {
    const deep = taLetterLayers(taRotation(30, 0), 200, orange, 0);
    const far = deep.at(-1)?.y ?? 0;
    expect(far).toBeGreaterThan(100);
    expect(deep.length).toBeLessThanOrEqual(96);
    deep.forEach((layer, index) => {
      const before = deep[index - 1] ?? { y: 0 };
      const step = layer.y - before.y;
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThanOrEqual(layer.y <= 24 ? 1.25 : 2.25);
    });
    // Deeper still than the stack can hold a px or two apart: evenly spread.
    expect(taLayerShares(1000)).toHaveLength(96);
    expect(taLayerShares(1000).at(-1)).toBe(1);
    expect(taLayerShares(10).at(-1)).toBe(1);
    expect(taLayerShares(0)).toEqual([]);
  });

  it("keeps a chain of filters short for deep letters", () => {
    const deep = taLetterLayers(taRotation(30, 0), 200, orange, 0);
    const chain = taDropShadows(deep).match(/drop-shadow\(/g) ?? [];
    expect(chain.length).toBeLessThanOrEqual(32);
    const steps = [...taDropShadows(deep).matchAll(/drop-shadow\(0px (-?[\d.]+)px 0 /g)];
    expect(steps.reduce((sum, step) => sum + Number(step[1]), 0)).toBeCloseTo(deep.at(-1)?.y ?? 0);
  });

  it("steps by a px at most, each step darker than the one before", () => {
    const layers = taLetterLayers(taRotation(30, 0), 14, orange, 0);
    expect(layers.length).toBeGreaterThanOrEqual(6);
    layers.forEach((layer, index) => {
      const before = layers[index - 1] ?? { x: 0, y: 0 };
      expect(Math.abs(layer.y - before.y)).toBeLessThanOrEqual(1.25);
      expect(layer.blur).toBe(0);
    });
    const red = (color: string) => Number(/rgb\((\d+)/.exec(color)?.[1]);
    expect(red(layers[0]?.color ?? "")).toBeLessThan(orange.r);
    expect(red(layers.at(-1)?.color ?? "")).toBeLessThan(red(layers[0]?.color ?? ""));
  });

  it("gives dark letters lighter sides, so the sides can be told from the face", () => {
    const [first] = taLetterLayers(taRotation(30, 0), 10, { r: 10, g: 10, b: 10 }, 0);
    expect(Number(/rgb\((\d+)/.exec(first?.color ?? "")?.[1])).toBeGreaterThan(40);
  });

  it("shades each run from its own color when asked to", () => {
    const [first] = taLetterLayers(taRotation(30, 0), 10, orange, 0, true);
    expect(first?.color).toMatch(/^color-mix\(in srgb, currentColor \d+%, black\)$/);
  });
});

describe("writing the stack", () => {
  const layers = taLetterLayers(taRotation(30, 0), 4, orange, 1);

  it("as a text-shadow, lists every layer by its own offset", () => {
    expect(taTextShadow([])).toBe("none");
    expect(taTextShadow(layers).split("),").length).toBe(layers.length);
    expect(taTextShadow(layers)).toContain("px 0px rgb(");
  });

  it("as drop-shadows, gives each layer its step from the one before", () => {
    expect(taDropShadows([])).toBe("none");
    const chain = taDropShadows(layers);
    const hard = layers.filter((layer) => layer.blur === 0);
    // The hard layers, and one soft shadow from the far end.
    expect(chain.match(/drop-shadow\(/g)).toHaveLength(hard.length + 1);
    const steps = [...chain.matchAll(/drop-shadow\(0px (-?[\d.]+)px 0 /g)].map((m) => Number(m[1]));
    expect(steps.reduce((sum, step) => sum + step, 0)).toBeCloseTo(hard.at(-1)?.y ?? 0);
  });
});
