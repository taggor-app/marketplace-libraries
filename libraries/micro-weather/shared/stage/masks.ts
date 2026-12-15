/**
 * What the drawing needs to know about the page near the view, kept for a band around it (the
 * view plus a margin) and made again only when the view leaves the band or the page is read
 * again:
 *
 * - the **air**: every cell that is not solid, so a storm's dusk and lightning fall only on the
 *   background and never darken a letter;
 * - the **openness**: how far each spot of the band is from anything solid, so lightning strikes
 *   only in open sky.
 */
import { clamp } from "../core/numbers";
import type { Rect } from "../core/shapes";
import type { Grid } from "../page/grid";

/** Page pixels simulated and drawn around the view on every side. */
export const MARGIN = 320;
/** Page pixels per block of the openness field. */
export const BLOCK = 16;
/** The farthest openness worth measuring, px. */
const OPEN_CAP = 400;

export interface Openness {
  readonly left: number;
  readonly top: number;
  readonly columns: number;
  readonly rows: number;
  /** Distance from each block's center to the nearest solid thing, px, up to OPEN_CAP. */
  readonly distance: Float32Array;
}

const canvasOf = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
};

/** The band around a view: the view plus the margin, on whole cells, inside the page. */
export const bandAround = (view: Rect, grid: Grid): Rect => {
  const cell = grid.cell;
  const x = Math.max(grid.left, Math.floor((view.x - MARGIN) / cell) * cell);
  const y = Math.max(grid.top, Math.floor((view.y - MARGIN) / cell) * cell);
  const right = Math.min(grid.left + grid.columns * cell, view.x + view.width + MARGIN);
  const bottom = Math.min(grid.top + grid.rows * cell, view.y + view.height + MARGIN);
  return { x, y, width: Math.max(cell, right - x), height: Math.max(cell, bottom - y) };
};

/** Whether a view is still well inside a band: half the margin left on every side it can have. */
const inside = (view: Rect, band: Rect, grid: Grid): boolean => {
  const half = MARGIN / 2;
  const pageRight = grid.left + grid.columns * grid.cell;
  const pageBottom = grid.top + grid.rows * grid.cell;
  return (
    (view.x - half >= band.x || band.x <= grid.left) &&
    (view.y - half >= band.y || band.y <= grid.top) &&
    (view.x + view.width + half <= band.x + band.width || band.x + band.width >= pageRight) &&
    (view.y + view.height + half <= band.y + band.height || band.y + band.height >= pageBottom)
  );
};

export class Masks {
  #grid: Grid | undefined;
  #band: Rect = { x: 0, y: 0, width: 0, height: 0 };
  #air: HTMLCanvasElement | undefined;
  #openness: Openness | undefined;
  /** Counts the bands made, so whatever is drawn from a band can tell when it is out of date. */
  version = 0;

  get band(): Rect {
    return this.#band;
  }

  /** Follows the view; makes a new band when the view nears the edge of this one. */
  follow(grid: Grid, view: Rect): void {
    if (grid === this.#grid && inside(view, this.#band, grid)) return;
    this.#grid = grid;
    this.#band = bandAround(view, grid);
    this.#air = undefined;
    this.#openness = undefined;
    this.version++;
  }

  /** The air of the band, one canvas pixel per cell, opaque white. */
  get air(): HTMLCanvasElement {
    this.#air ??= this.#paint();
    return this.#air;
  }

  #paint(): HTMLCanvasElement {
    const grid = this.#grid;
    const band = this.#band;
    if (grid === undefined) return canvasOf(1, 1);
    const cell = grid.cell;
    const c0 = Math.round((band.x - grid.left) / cell);
    const r0 = Math.round((band.y - grid.top) / cell);
    const columns = Math.ceil(band.width / cell);
    const rows = Math.ceil(band.height / cell);
    const canvas = canvasOf(columns, rows);
    const pen = canvas.getContext("2d");
    if (pen === null) return canvas;
    const image = pen.createImageData(columns, rows);
    const pixels = new Uint32Array(image.data.buffer);
    for (let r = 0; r < rows; r++) {
      const from = (r0 + r) * grid.columns + c0;
      const to = r * columns;
      for (let c = 0; c < columns; c++) {
        const solid = r0 + r < grid.rows && c0 + c < grid.columns && grid.cells[from + c] === 1;
        if (!solid) pixels[to + c] = 0xffffffff;
      }
    }
    pen.putImageData(image, 0, 0);
    return canvas;
  }

  /** How open each block of the band is: the distance to the nearest solid thing. */
  get openness(): Openness {
    this.#openness ??= this.#measure();
    return this.#openness;
  }

  #measure(): Openness {
    const grid = this.#grid;
    const band = this.#band;
    const columns = Math.max(1, Math.ceil(band.width / BLOCK));
    const rows = Math.max(1, Math.ceil(band.height / BLOCK));
    const distance = new Float32Array(columns * rows).fill(OPEN_CAP);
    if (grid !== undefined) {
      // A block is solid when any of its cells is.
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
          const gc0 = Math.max(0, Math.floor((band.x + c * BLOCK - grid.left) / grid.cell));
          const gr0 = Math.max(0, Math.floor((band.y + r * BLOCK - grid.top) / grid.cell));
          const gc1 = Math.min(grid.columns, gc0 + Math.ceil(BLOCK / grid.cell));
          const gr1 = Math.min(grid.rows, gr0 + Math.ceil(BLOCK / grid.cell));
          let found = false;
          for (let gr = gr0; gr < gr1 && !found; gr++) {
            const at = gr * grid.columns;
            for (let gc = gc0; gc < gc1; gc++) {
              if (grid.cells[at + gc] === 1) {
                found = true;
                break;
              }
            }
          }
          if (found) distance[r * columns + c] = 0;
        }
      }
      chamfer(distance, columns, rows, BLOCK);
    }
    return { left: band.x, top: band.y, columns, rows, distance };
  }

  /** The openness at a page point, px. */
  opennessAt(x: number, y: number): number {
    const open = this.openness;
    const c = clamp(Math.floor((x - open.left) / BLOCK), 0, open.columns - 1);
    const r = clamp(Math.floor((y - open.top) / BLOCK), 0, open.rows - 1);
    return open.distance[r * open.columns + c] ?? 0;
  }
}

/** Distances to the nearest zero, in two passes (a 3-4 chamfer, close to the true distance). */
export const chamfer = (field: Float32Array, columns: number, rows: number, step: number): void => {
  const straight = step;
  const diagonal = step * Math.SQRT2;
  const at = (c: number, r: number) =>
    c < 0 || r < 0 || c >= columns || r >= rows ? Infinity : field[r * columns + c]!;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const i = r * columns + c;
      field[i] = Math.min(
        field[i]!,
        at(c - 1, r) + straight,
        at(c, r - 1) + straight,
        at(c - 1, r - 1) + diagonal,
        at(c + 1, r - 1) + diagonal,
      );
    }
  }
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = columns - 1; c >= 0; c--) {
      const i = r * columns + c;
      field[i] = Math.min(
        field[i]!,
        at(c + 1, r) + straight,
        at(c, r + 1) + straight,
        at(c + 1, r + 1) + diagonal,
        at(c - 1, r + 1) + diagonal,
      );
    }
  }
};
