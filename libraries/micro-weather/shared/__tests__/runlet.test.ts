import { describe, expect, it } from "vitest";

import { Grid } from "../page/grid";
import { canGoOver, runDownWall } from "../weather/runlet";

/** Runs water down a wall until it stops running, and gives back where it went. */
const run = (grid: Grid, x: number, y: number, side: -1 | 1) => {
  const path: { x: number; y: number; next: string }[] = [];
  let at = { x, y };
  for (let step = 0; step < 100; step++) {
    const next = runDownWall(grid, at.x, at.y, side, 1);
    path.push(next);
    if (next.next !== "wall") break;
    at = next;
  }
  return path;
};

describe("water running down a wall", () => {
  it("hugs a straight wall and hangs where it ends", () => {
    const grid = Grid.fromRows([
      "####......",
      "####......",
      "####......",
      "####......",
      "..........",
    ]);
    const path = run(grid, 4.5, 0.5, 1);
    expect(path.every((step) => step.x === 4.5)).toBe(true);
    expect(path.at(-1)?.next).toBe("hang");
    expect(path.at(-1)?.y).toBeGreaterThanOrEqual(4);
  });

  it("follows a rounded corner as it curves back under", () => {
    const grid = Grid.fromRows([
      "######....",
      "######....",
      "#####.....",
      "####......",
      "###.......",
      "..........",
    ]);
    const path = run(grid, 6.5, 0.5, 1);
    const last = path.at(-1);
    expect(last?.next).toBe("hang");
    expect(last?.x).toBeLessThan(6.5);
  });

  it("follows a wall that leans out, and lands on what sticks out far below", () => {
    const grid = Grid.fromRows(["####........", "#####.......", "#####.......", "##########.."]);
    const path = run(grid, 4.5, 0.2, 1);
    expect(path.some((step) => step.x > 4.5)).toBe(true);
    expect(path.at(-1)?.next).toBe("ledge");
  });

  it("goes over the end of a ledge only where no wall rises", () => {
    const grid = Grid.fromRows(["....#", "#####"]);
    expect(canGoOver(grid, 3, 1, 1)).toBe(false);
    expect(canGoOver(grid, 0, 1, -1)).toBe(true);
  });
});
