import { describe, expect, it } from "vitest";

import { seeded } from "../core/random";
import { ringShape, roundedShape, type Corners, type Shape, type Sides } from "../core/shapes";
import { Grid } from "../page/grid";

/** The cells a shape covers, asked cell by cell: what painting by rows must come to. */
const cellByCell = (shape: Shape, columns: number, rows: number): Uint8Array => {
  const cells = new Uint8Array(columns * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (shape.contains(c + 0.5, r + 0.5)) cells[r * columns + c] = 1;
    }
  }
  return cells;
};

const differences = (a: Uint8Array, b: Uint8Array): number => {
  let count = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) count++;
  return count;
};

describe("painting a shape row by row", () => {
  it("covers the cells whose centers are inside a rounded box", () => {
    const random = seeded(7);
    for (let n = 0; n < 60; n++) {
      const rect = {
        x: random() * 30,
        y: random() * 30,
        width: 4 + random() * 80,
        height: 4 + random() * 60,
      };
      const corners = [0, 0, 0, 0].map(() => random() * 40) as unknown as Corners;
      const shape = roundedShape(rect, corners);
      const grid = new Grid(0, 0, 128, 100, 1).paint(shape);
      // A center that lies on the very edge of a curve may fall either way.
      expect(differences(grid.cells, cellByCell(shape, 128, 100))).toBeLessThanOrEqual(2);
    }
  });

  it("covers a border ring, each side on its own", () => {
    const random = seeded(11);
    for (let n = 0; n < 60; n++) {
      const rect = { x: 3.5, y: 2.25, width: 30 + random() * 80, height: 30 + random() * 60 };
      const widths = [0, 0, 0, 0].map(() => 1 + random() * 8) as unknown as Sides<number>;
      const corners = [0, 0, 0, 0].map(() => random() * 24) as unknown as Corners;
      const shown = [0, 0, 0, 0].map(() => random() < 0.7) as unknown as Sides<boolean>;
      const shape = ringShape(rect, widths, corners, shown);
      const grid = new Grid(0, 0, 128, 100, 1).paint(shape);
      expect(differences(grid.cells, cellByCell(shape, 128, 100))).toBeLessThanOrEqual(6);
    }
  });

  it("keeps inside a clipping box, and stamps what it marks", () => {
    const plane = new Uint32Array(40 * 40);
    const grid = new Grid(0, 0, 40, 40, 1).paint(
      roundedShape({ x: 0, y: 0, width: 40, height: 40 }),
      { x: 10, y: 10, width: 5, height: 5 },
      plane,
      7,
    );
    expect(grid.count()).toBe(25);
    expect(grid.solidAt(12, 12)).toBe(true);
    expect(grid.solidAt(16, 12)).toBe(false);
    expect(plane.filter((stamp) => stamp === 7)).toHaveLength(25);
  });
});
