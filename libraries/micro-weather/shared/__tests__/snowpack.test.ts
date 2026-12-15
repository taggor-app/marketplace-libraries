import { describe, expect, it } from "vitest";

import { Grid } from "../page/grid";
import { Relief } from "../page/relief";
import { REPOSE, Snowpack } from "../weather/snowpack";

/** A flat ledge 80 px wide, with open sky above, in 2 px cells. */
const shelf = () => {
  const rows = Array.from({ length: 40 }, (_, r) =>
    r >= 30 ? `${".".repeat(20)}${"#".repeat(40)}${".".repeat(20)}` : "",
  );
  return new Relief(Grid.fromRows(rows, 2));
};

describe("Snowpack", () => {
  it("settles into a loaf: deep in the middle, sloping to the ends, never past the depth", () => {
    const relief = shelf();
    const pack = new Snowpack(relief);
    pack.settle(0, 12);
    const depths = Array.from(pack.depth);
    const middle = depths[Math.floor(depths.length / 2)]!;
    expect(middle).toBeCloseTo(12, 0);
    expect(depths[0]!).toBeLessThan(middle);
    expect(Math.max(...depths)).toBeLessThanOrEqual(12);
    // No step between neighbors is steeper than snow holds.
    for (let i = 1; i < depths.length; i++) {
      expect(Math.abs(depths[i]! - depths[i - 1]!)).toBeLessThanOrEqual(REPOSE * 2 + 0.5);
    }
  });

  it("leaves the narrow tops of small letters bare", () => {
    const relief = new Relief(Grid.fromRows(["", "", "", "", "....####...."], 2));
    const pack = new Snowpack(relief);
    pack.settle(0, 12);
    expect(pack.total(0)).toBe(0);
  });

  it("keeps small text bare and gives larger text snow in proportion to its size", () => {
    const rows = Array.from({ length: 60 }, (_, r) => (r >= 50 ? "#".repeat(60) : ""));
    const lettered = (font: number) => {
      const grid = Grid.fromRows(rows, 2);
      const plane = new Uint32Array(grid.cells.length).fill(1);
      const word = { key: {}, part: 0, x: 0, y: 100, width: 120, height: 20, font };
      const pack = new Snowpack(new Relief(grid, { anchors: [word], plane }));
      pack.settle(0, 30);
      return Math.max(...pack.depth);
    };
    expect(lettered(16)).toBe(0);
    expect(lettered(40)).toBeGreaterThan(3);
    expect(lettered(40)).toBeLessThan(lettered(96));
  });

  it("lies on top of a frame, not on the floor inside it", () => {
    const relief = new Relief(
      Grid.fromRows(
        [
          "", //
          "",
          "",
          ".##############################.",
          ".#............................#.",
          ".#............................#.",
          ".#............................#.",
          ".##############################.",
        ],
        2,
      ),
    );
    const pack = new Snowpack(relief);
    for (let ledge = 0; ledge < relief.ledgeStart.length; ledge++) pack.settle(ledge, 12);
    const top = relief.nearest(15, 3, 0);
    const inside = relief.nearest(15, 7, 0);
    expect(pack.depth[top]).toBeGreaterThan(1);
    expect(pack.depth[inside]).toBe(0);
  });

  it("never fills more than its share of the air above a rest", () => {
    const rows = ["", "", "", "", "#".repeat(40), "", "", "", "", "#".repeat(40)];
    const relief = new Relief(Grid.fromRows(rows, 2));
    const pack = new Snowpack(relief);
    const lower = relief.ledgeOf[relief.nearest(5, 9, 0)]!;
    pack.settle(lower, 40);
    for (let i = 0; i < relief.count; i++) {
      if (relief.ledgeOf[i] === lower) expect(pack.depth[i]).toBeLessThanOrEqual(8 * 0.4 + 1e-6);
    }
  });

  it("slides off a slope steeper than it holds, and spills off the ends", () => {
    const relief = shelf();
    const pack = new Snowpack(relief);
    const end = relief.ledgeEnd[0]!;
    pack.depth[end] = 10;
    let spilled = 0;
    for (let step = 0; step < 40; step++) {
      pack.slump(0, 12, 0.5, step % 2 === 1, (_x, _y, amount, side) => {
        expect(side).toBe(1);
        spilled += amount;
      });
    }
    expect(spilled).toBeGreaterThan(0);
    expect(pack.depth[end]).toBeLessThan(10);
    expect(pack.total(0) + spilled).toBeCloseTo(10, 3);
  });

  it("melts around a point and leaves the rest", () => {
    const relief = shelf();
    const pack = new Snowpack(relief);
    pack.settle(0, 12);
    const before = pack.total(0);
    const x = relief.x(relief.ledgeStart[0]!);
    const melted = pack.meltNear([0], x, relief.y(0), 12, 100);
    expect(melted).toBeGreaterThan(0);
    expect(pack.total(0)).toBeCloseTo(before - melted, 3);
    expect(pack.depth[relief.ledgeEnd[0]!]).toBeGreaterThan(0);
  });

  it("is blown off by a gust, which reports the snow it lifts", () => {
    const relief = shelf();
    const pack = new Snowpack(relief);
    pack.settle(0, 12);
    const before = pack.total(0);
    let lifted = 0;
    pack.blow(0, 0.5, (_rest, amount) => (lifted += amount));
    expect(pack.total(0)).toBeCloseTo(before - lifted, 3);
    expect(lifted).toBeGreaterThan(before * 0.3);
  });
});
