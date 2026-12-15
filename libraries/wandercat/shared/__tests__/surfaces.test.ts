import { describe, expect, it } from "vitest";

import { TRANSPARENT, WHITE, type Rgba } from "../core/color";
import type { Rect } from "../core/shapes";
import {
  boxShapes,
  fillIsSolid,
  isBackdrop,
  solidBorders,
  textIsSolid,
  type BorderFacts,
  type BoxFacts,
} from "../world/surfaces";

const NIGHT: Rgba = [11, 11, 18, 1];
const RED: Rgba = [229, 36, 59, 1];
const view: Rect = { x: 0, y: 0, width: 1000, height: 800 };
const none: BorderFacts = { width: 0, color: TRANSPARENT, drawn: false };

const box = (facts: Partial<BoxFacts> = {}): BoxFacts => ({
  rect: { x: 10, y: 10, width: 170, height: 90 },
  corners: [0, 0, 0, 0],
  background: TRANSPARENT,
  borders: [none, none, none, none],
  opacity: 1,
  behind: NIGHT,
  shown: true,
  ...facts,
});

const border = (color: Rgba, width = 4, drawn = true): BorderFacts => ({ width, color, drawn });

describe("isBackdrop", () => {
  it("calls a box larger than a fifth of the view a background", () => {
    expect(isBackdrop({ x: 0, y: 0, width: 1000, height: 200 }, view)).toBe(true);
    expect(isBackdrop({ x: 0, y: 0, width: 400, height: 300 }, view)).toBe(false);
  });
});

describe("fillIsSolid", () => {
  it("a red box on a dark page is solid", () => {
    expect(fillIsSolid(box({ background: RED }), view)).toBe(true);
  });

  it("a box in the page's own color is air", () => {
    expect(fillIsSolid(box({ background: NIGHT }), view)).toBe(false);
  });

  it("a transparent box is air", () => {
    expect(fillIsSolid(box(), view)).toBe(false);
  });

  it("a nearly invisible box (opacity 0.04) is air", () => {
    expect(fillIsSolid(box({ background: RED, opacity: 0.04 }), view)).toBe(false);
  });

  it("a hidden box is air", () => {
    expect(fillIsSolid(box({ background: RED, shown: false }), view)).toBe(false);
  });

  it("a whole section in another color is a background to walk in, not a block", () => {
    const section = box({ background: WHITE, rect: { x: 0, y: 0, width: 1000, height: 900 } });
    expect(fillIsSolid(section, view)).toBe(false);
  });
});

describe("solidBorders", () => {
  it("a white border on a dark page is solid on every side", () => {
    const b = border(WHITE);
    expect(solidBorders(box({ borders: [b, b, b, b] }))).toEqual([true, true, true, true]);
  });

  it("a border in the page's own color is air", () => {
    const b = border(NIGHT);
    expect(solidBorders(box({ borders: [b, b, b, b] }))).toEqual([false, false, false, false]);
  });

  it("judges each side on its own", () => {
    const borders = [
      border(WHITE),
      border(NIGHT),
      border(WHITE, 0),
      border(WHITE, 4, false),
    ] as const;
    expect(solidBorders(box({ borders }))).toEqual([true, false, false, false]);
  });

  it("a hidden box has no solid borders", () => {
    const b = border(WHITE);
    expect(solidBorders(box({ borders: [b, b, b, b], shown: false }))).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it("borders count even on a box large enough to be a background", () => {
    const b = border(WHITE);
    const big = box({ borders: [b, b, b, b], rect: { x: 0, y: 0, width: 1000, height: 900 } });
    expect(solidBorders(big)).toEqual([true, true, true, true]);
  });
});

describe("textIsSolid", () => {
  it("dark text on white is solid; white on white is air", () => {
    expect(textIsSolid({ color: [17, 17, 24, 1], opacity: 1, behind: WHITE, shown: true })).toBe(
      true,
    );
    expect(textIsSolid({ color: WHITE, opacity: 1, behind: WHITE, shown: true })).toBe(false);
  });

  it("text in the page's color is air, and so is hidden text", () => {
    expect(textIsSolid({ color: NIGHT, opacity: 1, behind: NIGHT, shown: true })).toBe(false);
    expect(textIsSolid({ color: WHITE, opacity: 1, behind: NIGHT, shown: false })).toBe(false);
  });
});

describe("boxShapes", () => {
  it("gives nothing for an empty or zero-sized box", () => {
    expect(boxShapes(box(), view)).toEqual([]);
    expect(
      boxShapes(box({ background: RED, rect: { x: 0, y: 0, width: 0, height: 9 } }), view),
    ).toEqual([]);
  });

  it("gives the fill of a solid box, with its rounded corners", () => {
    const shapes = boxShapes(box({ background: RED, corners: [30, 30, 0, 0] }), view);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]?.contains(12, 12)).toBe(false);
    expect(shapes[0]?.contains(95, 12)).toBe(true);
  });

  it("gives a hollow ring for a box with only a border", () => {
    const b = border(WHITE);
    const shapes = boxShapes(box({ borders: [b, b, b, b] }), view);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]?.contains(95, 11)).toBe(true);
    expect(shapes[0]?.contains(95, 55)).toBe(false);
  });

  it("gives both for a filled box with a border", () => {
    const b = border(WHITE);
    expect(boxShapes(box({ background: RED, borders: [b, b, b, b] }), view)).toHaveLength(2);
  });
});
