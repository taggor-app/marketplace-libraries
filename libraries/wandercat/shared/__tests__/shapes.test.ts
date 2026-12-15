import { describe, expect, it } from "vitest";

import {
  fitCorners,
  innerBox,
  insideRounded,
  ringShape,
  roundedShape,
  sideOf,
  SQUARE,
  type Rect,
} from "../core/shapes";

const box: Rect = { x: 0, y: 0, width: 200, height: 100 };

describe("fitCorners", () => {
  it("keeps radii that fit", () => {
    expect(fitCorners(box, [10, 20, 30, 40])).toEqual([10, 20, 30, 40]);
  });

  it("shrinks all radii by one factor when two on a side overlap, as CSS does", () => {
    // A pill: 999px radii on a 200x100 box become 50px each.
    expect(fitCorners(box, [999, 999, 999, 999])).toEqual([50, 50, 50, 50]);
  });

  it("treats negative radii as square", () => {
    expect(fitCorners(box, [-5, 0, 0, 0])).toEqual([0, 0, 0, 0]);
  });

  it("copes with an empty box", () => {
    const empty = { x: 0, y: 0, width: 0, height: 0 };
    expect(fitCorners(empty, [0, 0, 0, 0])).toEqual([0, 0, 0, 0]);
  });
});

describe("insideRounded", () => {
  it("is the whole box without radii, and nothing outside", () => {
    expect(insideRounded(0, 0, box, SQUARE)).toBe(true);
    expect(insideRounded(199.9, 99.9, box, SQUARE)).toBe(true);
    expect(insideRounded(200, 50, box, SQUARE)).toBe(false);
    expect(insideRounded(-0.1, 50, box, SQUARE)).toBe(false);
  });

  it("cuts the corners along their circles", () => {
    const corners = [40, 40, 40, 40] as const;
    expect(insideRounded(1, 1, box, corners)).toBe(false);
    expect(insideRounded(199, 1, box, corners)).toBe(false);
    expect(insideRounded(199, 99, box, corners)).toBe(false);
    expect(insideRounded(1, 99, box, corners)).toBe(false);
    // On the circle's diagonal, just inside.
    const d = 40 - 40 / Math.SQRT2 + 0.5;
    expect(insideRounded(d, d, box, corners)).toBe(true);
    expect(insideRounded(100, 0, box, corners)).toBe(true);
  });

  it("follows a dome: a half circle on top of a box", () => {
    const dome: Rect = { x: 0, y: 0, width: 230, height: 120 };
    const corners = [115, 115, 0, 0] as const;
    // The top of the curve 57.5px from the left edge is 115 - sqrt(115² - 57.5²) ≈ 15.4px down.
    expect(insideRounded(57.5, 15, dome, corners)).toBe(false);
    expect(insideRounded(57.5, 16, dome, corners)).toBe(true);
    // The bottom corners stay square.
    expect(insideRounded(0.5, 119.5, dome, corners)).toBe(true);
  });
});

describe("innerBox", () => {
  it("is the padding box, with radii shrunk by the borders", () => {
    const inner = innerBox(box, [4, 2, 6, 8], [20, 20, 20, 20]);
    expect(inner.rect).toEqual({ x: 8, y: 4, width: 190, height: 90 });
    expect(inner.corners).toEqual([12, 16, 14, 12]);
  });

  it("never goes below zero", () => {
    const inner = innerBox({ x: 0, y: 0, width: 10, height: 10 }, [8, 8, 8, 8], SQUARE);
    expect(inner.rect.width).toBe(0);
    expect(inner.rect.height).toBe(0);
  });
});

describe("sideOf", () => {
  it.each([
    [100, 1, 0],
    [199, 50, 1],
    [100, 99, 2],
    [1, 50, 3],
  ] as const)("puts (%d, %d) on side %d", (x, y, side) => {
    expect(sideOf(x, y, box)).toBe(side);
  });
});

describe("shapes", () => {
  it("a rounded shape contains what insideRounded says", () => {
    const shape = roundedShape(box, [30, 0, 0, 0]);
    expect(shape.bounds).toBe(box);
    expect(shape.contains(1, 1)).toBe(false);
    expect(shape.contains(199, 1)).toBe(true);
  });

  it("a ring is the border only, with the inside empty", () => {
    const ring = ringShape(box, [4, 4, 4, 4], SQUARE, [true, true, true, true]);
    expect(ring.contains(100, 2)).toBe(true);
    expect(ring.contains(100, 50)).toBe(false);
    expect(ring.contains(2, 50)).toBe(true);
    expect(ring.contains(198, 50)).toBe(true);
    expect(ring.contains(100, 98)).toBe(true);
  });

  it("a ring keeps only the sides that are shown", () => {
    const ring = ringShape(box, [4, 4, 4, 4], SQUARE, [true, false, false, false]);
    expect(ring.contains(100, 2)).toBe(true);
    expect(ring.contains(198, 50)).toBe(false);
    expect(ring.contains(100, 98)).toBe(false);
    expect(ring.contains(2, 50)).toBe(false);
  });

  it("a round ring (a circle's border) is empty in the middle and at the corners", () => {
    const circle: Rect = { x: 0, y: 0, width: 140, height: 140 };
    const ring = ringShape(circle, [6, 6, 6, 6], [70, 70, 70, 70], [true, true, true, true]);
    expect(ring.contains(70, 3)).toBe(true);
    expect(ring.contains(70, 70)).toBe(false);
    expect(ring.contains(2, 2)).toBe(false);
  });
});
