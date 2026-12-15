import { describe, expect, it } from "vitest";

import { Grid } from "../page/grid";
import { carry, Relief, type Anchor } from "../page/relief";

/** A relief from rows of text, one px per cell: `#` is solid. */
const reliefOf = (rows: readonly string[]) => new Relief(Grid.fromRows(rows));

describe("Relief", () => {
  it("finds a rest on top of every solid column with air above", () => {
    const relief = reliefOf([
      "..........", //
      "..####....",
      "..####..#.",
      "..####..#.",
    ]);
    expect(relief.count).toBe(5);
    const tops = Array.from({ length: relief.count }, (_, i) => [relief.column[i], relief.row[i]]);
    expect(tops).toEqual([
      [2, 1],
      [3, 1],
      [4, 1],
      [5, 1],
      [8, 2],
    ]);
  });

  it("links neighboring rests at about the same height into one ledge", () => {
    const relief = reliefOf([
      "............", //
      ".####.......",
      ".####...##..",
      ".####...##..",
    ]);
    expect(relief.ledgeStart.length).toBe(2);
    const first = relief.ledgeOf[0];
    expect(relief.ledgeOf[3]).toBe(first);
    expect(relief.ledgeOf[4]).not.toBe(first);
  });

  it("keeps a rounded corner linked down its curve, and breaks a ledge at a cliff", () => {
    const relief = new Relief(
      Grid.fromRows(
        [
          "..............................",
          "..........######..............",
          "........##########............",
          ".......############...........",
          ".......############...........",
          ".......############...........",
          ".......############...........",
          ".......############...........",
          ".......############...........",
          ".......############.........##",
          ".......############.........##",
        ],
        2,
      ),
    );
    // The dome is one ledge; the block far right is another.
    expect(relief.ledgeStart.length).toBe(2);
  });

  it("measures the air above each rest, and treats the top of the page as open sky", () => {
    const relief = reliefOf([
      "....#....", //
      ".........",
      ".........",
      "....#....",
    ]);
    const under = relief.nearest(4, 3, 0);
    expect(relief.room[under]).toBe(2);
    const top = relief.nearest(4, 0, 0);
    expect(top).toBe(-1);
  });

  it("finds flat undersides long enough for icicles", () => {
    const relief = new Relief(
      Grid.fromRows(
        [
          "..........", //
          ".########.",
          "..........",
          "..........",
          "....#.....",
        ],
        2,
      ),
    );
    expect(relief.undersides).toHaveLength(1);
    expect(relief.undersides[0]).toMatchObject({ row: 1, from: 1, to: 8, below: 4 });
  });

  it("lists the ledges near a stretch of the page once each, by bands of 256 px", () => {
    const rows = Array.from({ length: 600 }, (_, r) => (r % 100 === 50 ? ".####." : "......"));
    const relief = reliefOf(rows);
    expect(relief.ledgesIn(0, 599)).toHaveLength(6);
    // Rows 50, 150 and 250 share the first band; 350 and 450 the second.
    expect(relief.ledgesIn(0, 120)).toHaveLength(3);
    expect(relief.ledgesIn(300, 400)).toHaveLength(2);
  });
});

describe("a relief measured again", () => {
  /** A page of blocks and gaps, the same every time. */
  const page = (columns: number) => {
    const rows: string[] = [];
    for (let r = 0; r < 60; r++) {
      let row = "";
      for (let c = 0; c < columns; c++) {
        const block = ((c >> 3) * 7 + (r >> 2) * 13) % 5 < 2;
        row += block && r % 11 !== 0 ? "#" : ".";
      }
      rows.push(row);
    }
    return rows;
  };

  it("finds the same rests and undersides a word at a time as a cell at a time", () => {
    // 64 columns are read in words; the same page with one more column of air, cell by cell.
    const wide = reliefOf(page(64));
    const odd = reliefOf(page(64).map((row) => `${row}.`));
    expect(wide.count).toBeGreaterThan(100);
    expect(Array.from(wide.column)).toEqual(Array.from(odd.column));
    expect(Array.from(wide.row)).toEqual(Array.from(odd.row));
    expect(Array.from(wide.room)).toEqual(Array.from(odd.room));
    expect(Array.from(wide.leftOf)).toEqual(Array.from(odd.leftOf));
    expect(wide.undersides).toEqual(odd.undersides);
  });

  it("keeps what it measured when the grid is the same, and takes the anchors anew", () => {
    const rows = page(64);
    const before = reliefOf(rows);
    const grid = Grid.fromRows(rows);
    const anchor: Anchor = { key: {}, part: -1, x: 0, y: 0, width: 64, height: 60, font: 0 };
    const after = new Relief(
      grid,
      { anchors: [anchor], plane: new Uint32Array(64 * 60).fill(1) },
      before,
    );
    expect(after.shares(before)).toBe(true);
    expect(after.column).toBe(before.column);
    expect(after.anchorOf[0]).toBe(0);
    expect(before.anchorOf[0]).toBe(-1);
    grid.cells[0] = 1;
    expect(new Relief(grid, undefined, before).shares(before)).toBe(false);
  });
});

describe("what a ledge is", () => {
  it("evens the shelter of a line of text above along the ledge below", () => {
    // Letters above every other stretch of a long ledge.
    const letters = Array.from({ length: 12 }, (_, n) => (n % 2 === 0 ? "####" : "....")).join("");
    const relief = reliefOf([letters, "", "", "", "", "", "#".repeat(48)]);
    const ledge = relief.ledgeOf[relief.nearest(24, 6, 0)]!;
    const seen: number[] = [];
    for (let rest = relief.ledgeStart[ledge]!; rest >= 0; rest = relief.rightOf[rest]!) {
      seen.push(relief.sky[rest]!);
    }
    // No rest is wholly sheltered or wholly open: the letters cast one soft shelter.
    expect(Math.min(...seen)).toBeGreaterThan(0.2);
    expect(Math.max(...seen)).toBeLessThan(0.8);
  });

  it("knows the floor inside a frame from the top of a box", () => {
    const relief = reliefOf([
      "............", //
      ".##########.",
      ".#........#.",
      ".#........#.",
      ".##########.",
    ]);
    const top = relief.ledgeOf[relief.nearest(5, 1, 0)]!;
    const inside = relief.ledgeOf[relief.nearest(5, 4, 0)]!;
    expect(relief.floor[top]).toBe(0);
    expect(relief.floor[inside]).toBe(1);
  });
});

describe("carry", () => {
  it("moves amounts to the rest nearest their old place, and drops them where the ledge is gone", () => {
    const before = reliefOf(["......", ".##...", ".##.#."]);
    const after = reliefOf(["......", "......", ".##..."]);
    const amounts = new Float32Array(before.count);
    amounts.fill(3);
    const moved = carry(before, amounts, after);
    expect(Array.from(moved)).toEqual([3, 3]);
  });

  /** A relief whose every solid cell belongs to one anchor: a box at `x`, `y` on the page. */
  const boxed = (rows: readonly string[], key: object, x: number, y: number, width = 4) => {
    const grid = Grid.fromRows(rows);
    const plane = new Uint32Array(grid.cells.length);
    grid.cells.forEach((cell, index) => {
      if (cell === 1) plane[index] = 1;
    });
    const anchor: Anchor = { key, part: -1, x, y, width, height: 1, font: 0 };
    return new Relief(grid, { anchors: [anchor], plane });
  };

  it("takes what lies on a box along when the page moves the box", () => {
    const box = {};
    const before = boxed(["..........", ".####.....", ".........."], box, 1, 1);
    // The box is now three cells to the right and two rows down.
    const after = boxed(["", "", "", "....####..", ".........."], box, 4, 3);
    const amounts = Float32Array.from([1, 2, 3, 4]);
    expect(Array.from(carry(before, amounts, after))).toEqual([1, 2, 3, 4]);
  });

  it("spreads it in proportion when the box changed size, leaving no gap between", () => {
    const box = {};
    const before = boxed(["..........", ".####.....", ".........."], box, 1, 1, 4);
    const after = boxed(["..........", ".########.", ".........."], box, 1, 1, 8);
    const moved = Array.from(carry(before, Float32Array.from([2, 2, 2, 2]), after));
    // Each old rest lands two cells apart; the rests between take after their neighbors.
    expect(moved).toEqual([0, 2, 2, 2, 2, 2, 2, 2]);
  });

  it("lets go of what lay on a box that is gone", () => {
    const before = boxed(["..........", ".####.....", ".........."], {}, 1, 1);
    const after = boxed(["..........", ".####.....", ".........."], {}, 1, 1);
    expect(Array.from(carry(before, Float32Array.from([2, 2, 2, 2]), after))).toEqual([0, 0, 0, 0]);
  });
});
