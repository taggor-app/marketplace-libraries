import { describe, expect, it } from "vitest";

import { Grid } from "../page/grid";
import { bandAround, chamfer, MARGIN } from "../stage/masks";

describe("chamfer", () => {
  it("measures the straight-line distance to the nearest zero, within a small error", () => {
    const field = new Float32Array(25).fill(1000);
    field[12] = 0;
    chamfer(field, 5, 5, 10);
    expect(field[12]).toBe(0);
    expect(field[13]).toBe(10);
    expect(field[0]).toBeCloseTo(Math.SQRT2 * 20, 5);
  });
});

describe("bandAround", () => {
  it("takes the view and a margin, inside the page, on whole cells", () => {
    const grid = new Grid(0, 0, 1000, 5000, 2);
    const band = bandAround({ x: 0, y: 2000, width: 1200, height: 800 }, grid);
    expect(band.x).toBe(0);
    expect(band.y).toBe(2000 - MARGIN);
    expect(band.height).toBe(800 + 2 * MARGIN);
    expect(band.x + band.width).toBeLessThanOrEqual(2000);
  });
});
