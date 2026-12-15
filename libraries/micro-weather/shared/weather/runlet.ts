/**
 * How water runs down the page, as pure steps over the grid: along a ledge to its end, over the
 * edge, down the side of the box hugging its wall (and around the curve of a rounded corner), and
 * off the bottom, where it hangs and drips.
 */
import type { Grid } from "../page/grid";

/** Where a step down a wall left the water. */
export interface WallStep {
  readonly x: number;
  readonly y: number;
  /** "wall": still running down it; "ledge": it met something below to run along; "hang": the wall ended. */
  readonly next: "wall" | "ledge" | "hang";
}

/** How far a wall may curve back under the water in one step, in cells. */
const CURVE_CELLS = 3;

/**
 * Water running down a wall moves `dy` px. `side` is the side the water is on: the wall is one
 * cell the other way (-side). It keeps to the wall as it leans out or curves back, lands on what
 * sticks out far below it, and hangs where the wall ends.
 */
export const runDownWall = (
  grid: Grid,
  x: number,
  y: number,
  side: -1 | 1,
  dy: number,
): WallStep => {
  const cell = grid.cell;
  let at = y;
  let across = x;
  const steps = Math.max(1, Math.ceil(dy / cell));
  const each = dy / steps;
  for (let n = 0; n < steps; n++) {
    const next = at + each;
    // The wall leans out below (the upper curve of a rounded corner): the water follows it out.
    if (grid.solidAt(across, next)) {
      let out = 0;
      for (let k = 1; k <= CURVE_CELLS && out === 0; k++) {
        if (!grid.solidAt(across + side * cell * k, next)) out = k;
      }
      // Something sticks out too far below: the water lands on it.
      if (out === 0) return { x: across, y: grid.top + grid.rowOf(next) * cell, next: "ledge" };
      across += side * cell * out;
    }
    at = next;
    if (grid.solidAt(across - side * cell, at)) continue;
    // The wall curves back (a rounded corner): follow it in.
    let found = false;
    for (let k = 1; k <= CURVE_CELLS; k++) {
      if (grid.solidAt(across - side * cell * (k + 1), at)) {
        across -= side * cell * k;
        found = true;
        break;
      }
    }
    if (!found) return { x: across, y: at, next: "hang" };
  }
  return { x: across, y: at, next: "wall" };
};

/**
 * Whether water at the end of a ledge, going `side`, can go over the edge: the cell beside it is
 * air (a wall rising there keeps the water on the ledge).
 */
export const canGoOver = (grid: Grid, column: number, row: number, side: -1 | 1): boolean =>
  !grid.solidCell(column + side, row) && !grid.solidCell(column + side, row - 1);
