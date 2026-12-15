import { describe, expect, it } from "vitest";

import { ringShape, roundedShape, type Rect, type Shape } from "../core/shapes";
import { either, EMPTY, Grid, touches, walled } from "../world/world";

describe("Grid", () => {
  it("reads rows of text: # is solid", () => {
    const grid = Grid.fromRows(["..#", "###"]);
    expect(grid.solidAt(2, 0)).toBe(true);
    expect(grid.solidAt(0, 0)).toBe(false);
    expect(grid.solidAt(0.9, 1.9)).toBe(true);
    expect(grid.count()).toBe(4);
  });

  it("is air outside itself", () => {
    const grid = Grid.fromRows(["###"]);
    expect(grid.solidAt(-1, 0)).toBe(false);
    expect(grid.solidAt(3, 0)).toBe(false);
    expect(grid.solidAt(0, 1)).toBe(false);
  });

  it("maps page pixels to cells with its own size and origin", () => {
    const grid = Grid.fromRows([".#"], 2, 100, 50);
    expect(grid.solidAt(102, 50)).toBe(true);
    expect(grid.solidAt(103.9, 51.9)).toBe(true);
    expect(grid.solidAt(101.9, 50)).toBe(false);
  });

  it("covers an area with enough cells", () => {
    const grid = Grid.covering({ x: 0, y: 0, width: 101, height: 50 }, 2);
    expect(grid.columns).toBe(51);
    expect(grid.rows).toBe(25);
  });

  it("paints a shape into the cells whose centers it holds", () => {
    const grid = Grid.covering({ x: 0, y: 0, width: 100, height: 100 }, 2);
    grid.paint(roundedShape({ x: 10, y: 10, width: 20, height: 20 }));
    expect(grid.count()).toBe(100);
    expect(grid.solidAt(10, 10)).toBe(true);
    expect(grid.solidAt(29.9, 29.9)).toBe(true);
    expect(grid.solidAt(30, 30)).toBe(false);
  });

  it("paints only the part of a shape inside the grid", () => {
    const grid = Grid.covering({ x: 0, y: 0, width: 10, height: 10 }, 1);
    grid.paint(roundedShape({ x: -50, y: 5, width: 100, height: 100 }));
    expect(grid.count()).toBe(50);
  });

  it("paints a round shape round", () => {
    const grid = Grid.covering({ x: 0, y: 0, width: 40, height: 40 }, 1);
    grid.paint(roundedShape({ x: 0, y: 0, width: 40, height: 40 }, [20, 20, 20, 20]));
    expect(grid.solidAt(20, 20)).toBe(true);
    expect(grid.solidAt(1, 1)).toBe(false);
    // Close to π·20² cells.
    expect(grid.count()).toBeGreaterThan(1200);
    expect(grid.count()).toBeLessThan(1310);
  });
});

describe("painting a box", () => {
  /** The same shape, asked cell by cell: without the rows it knows are full or empty. */
  const plain = (shape: Shape): Shape => ({ bounds: shape.bounds, contains: shape.contains });
  const cells = (shape: Shape, clip?: Rect) => {
    const grid = Grid.covering({ x: 0, y: 0, width: 300, height: 200 }, 2);
    grid.paint(shape, clip);
    return Array.from({ length: grid.rows * grid.columns }, (_, at) =>
      grid.solidAt((at % grid.columns) * 2 + 1, Math.floor(at / grid.columns) * 2 + 1),
    );
  };
  const box = { x: 13.5, y: 9.25, width: 241, height: 157 };
  const shapes: [string, Shape][] = [
    ["a square box", roundedShape(box)],
    ["a rounded box", roundedShape(box, [24, 6, 40, 0])],
    ["a pill", roundedShape({ x: 20, y: 40, width: 200, height: 30 }, [999, 999, 999, 999])],
    ["a border ring", ringShape(box, [3, 5, 2, 7], [18, 18, 30, 4], [true, true, true, true])],
    [
      "a ring with sides off",
      ringShape(box, [4, 4, 4, 4], [0, 0, 0, 0], [true, false, true, false]),
    ],
  ];

  it.each(shapes)("fills %s exactly as asking it cell by cell does", (_name, shape) => {
    expect(cells(shape)).toEqual(cells(plain(shape)));
    const clip = { x: 60, y: -1e7, width: 120, height: 2e7 };
    expect(cells(shape, clip)).toEqual(cells(plain(shape), clip));
  });
});

describe("walled and either", () => {
  const world = walled(EMPTY, { left: 0, right: 100, bottom: 50 });

  it("is solid beyond the walls and below the floor", () => {
    expect(world.solidAt(-0.5, 10)).toBe(true);
    expect(world.solidAt(100, 10)).toBe(true);
    expect(world.solidAt(50, 50)).toBe(true);
    expect(world.solidAt(50, 49.9)).toBe(false);
    expect(world.solidAt(50, -1000)).toBe(false);
  });

  it("joins worlds", () => {
    const joined = either(Grid.fromRows(["#"]), Grid.fromRows(["", ".#"]));
    expect(joined.solidAt(0, 0)).toBe(true);
    expect(joined.solidAt(1, 1)).toBe(true);
    expect(joined.solidAt(1, 0)).toBe(false);
  });
});

describe("touches", () => {
  const grid = Grid.fromRows(["..........", "....#.....", ".........."]);

  it("finds a single solid pixel along a box's edge", () => {
    expect(touches(grid, 0, 0, 5, 2)).toBe(true);
    expect(touches(grid, 5, 0, 5, 3)).toBe(false);
    expect(touches(grid, 0, 2, 10, 1)).toBe(false);
  });

  it("finds it on every edge", () => {
    expect(touches(grid, 4, 1, 3, 3)).toBe(true); // top-left corner
    expect(touches(grid, 2, 0, 3, 2)).toBe(true); // bottom-right corner
    expect(touches(grid, 0, 0, 5, 3)).toBe(true); // right edge
    expect(touches(grid, 4, 0, 3, 3)).toBe(true); // left edge
  });
});
