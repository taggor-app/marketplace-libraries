/**
 * The world characters walk in: a question, "is this point solid?", asked in page pixels.
 *
 * A world comes from a source: the page's visible surfaces painted into a grid, or only the
 * edges of the screen. Characters never ask more than that, so any source fits.
 */
import type { Rect, Shape } from "../core/shapes";

export interface World {
  solidAt(x: number, y: number): boolean;
}

export const EMPTY: World = { solidAt: () => false };

/** A grid of cells, each solid or air; points outside it are air. */
export class Grid implements World {
  readonly cells: Uint8Array;

  constructor(
    readonly left: number,
    readonly top: number,
    readonly columns: number,
    readonly rows: number,
    /** Page pixels per cell. */
    readonly cell: number,
    cells?: Uint8Array,
  ) {
    this.cells = cells ?? new Uint8Array(columns * rows);
  }

  /** A blank grid that covers `area`. */
  static covering(area: Rect, cell: number): Grid {
    return new Grid(
      area.x,
      area.y,
      Math.max(0, Math.ceil(area.width / cell)),
      Math.max(0, Math.ceil(area.height / cell)),
      cell,
    );
  }

  /** A grid drawn as text: `#` is solid, anything else is air. Handy in tests. */
  static fromRows(rows: readonly string[], cell = 1, left = 0, top = 0): Grid {
    const columns = Math.max(0, ...rows.map((row) => row.length));
    const grid = new Grid(left, top, columns, rows.length, cell);
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === "#") grid.cells[r * columns + c] = 1;
    });
    return grid;
  }

  solidAt(x: number, y: number): boolean {
    const c = Math.floor((x - this.left) / this.cell);
    const r = Math.floor((y - this.top) / this.cell);
    if (c < 0 || r < 0 || c >= this.columns || r >= this.rows) return false;
    return this.cells[r * this.columns + c] === 1;
  }

  /** Marks solid every cell whose center is inside the shape (and inside `clip`, when given). */
  paint(shape: Shape, clip?: Rect): this {
    const { bounds } = shape;
    const left = Math.max(bounds.x, clip?.x ?? -Infinity);
    const top = Math.max(bounds.y, clip?.y ?? -Infinity);
    const right = Math.min(
      bounds.x + bounds.width,
      clip === undefined ? Infinity : clip.x + clip.width,
    );
    const bottom = Math.min(
      bounds.y + bounds.height,
      clip === undefined ? Infinity : clip.y + clip.height,
    );
    const c0 = Math.max(0, Math.floor((left - this.left) / this.cell));
    const r0 = Math.max(0, Math.floor((top - this.top) / this.cell));
    const c1 = Math.min(this.columns, Math.ceil((right - this.left) / this.cell));
    const r1 = Math.min(this.rows, Math.ceil((bottom - this.top) / this.cell));
    // The columns whose cell centers fall inside a band, as [first, end).
    const span = (band: Rect | undefined): readonly [number, number] => {
      if (band === undefined) return [0, 0];
      const first = Math.ceil((band.x - this.left) / this.cell - 0.5);
      const end = Math.ceil((band.x + band.width - this.left) / this.cell - 0.5);
      return [Math.max(c0, first), Math.min(c1, end)];
    };
    const within = (band: Rect | undefined, y: number) =>
      band !== undefined && y >= band.y && y < band.y + band.height;
    const [s0, s1] = span(shape.solid);
    const [h0, h1] = span(shape.hollow);
    for (let r = r0; r < r1; r++) {
      const y = this.top + (r + 0.5) * this.cell;
      const row = r * this.columns;
      // Rows no corner reaches are filled, or skipped, without asking the shape cell by cell.
      const filled = within(shape.solid, y);
      const skipped = within(shape.hollow, y);
      for (let c = c0; c < c1; c++) {
        if (filled && c >= s0 && c < s1) {
          this.cells[row + c] = 1;
          continue;
        }
        if (skipped && c >= h0 && c < h1) {
          c = h1 - 1;
          continue;
        }
        if (shape.contains(this.left + (c + 0.5) * this.cell, y)) this.cells[row + c] = 1;
      }
    }
    return this;
  }

  /** How many cells are solid. */
  count(): number {
    let total = 0;
    for (const cell of this.cells) total += cell;
    return total;
  }
}

/** The world inside walls: solid left of `left`, right of `right` and below `bottom`. */
export const walled = (
  world: World,
  limits: { readonly left: number; readonly right: number; readonly bottom: number },
): World => ({
  solidAt: (x, y) =>
    x < limits.left || x >= limits.right || y >= limits.bottom || world.solidAt(x, y),
});

/**
 * A world between two sides that move: solid left of `left` and from `right` on, whatever the
 * world inside is. The sides of the window fence the cats in this way, and follow it as it
 * scrolls sideways or changes width.
 */
export class Fenced implements World {
  inside: World = EMPTY;
  left = -Infinity;
  right = Infinity;

  solidAt(x: number, y: number): boolean {
    return x < this.left || x >= this.right || this.inside.solidAt(x, y);
  }
}

/** Solid wherever any of the worlds is. */
export const either = (...worlds: readonly World[]): World => ({
  solidAt: (x, y) => worlds.some((world) => world.solidAt(x, y)),
});

/**
 * Whether a box at (x, y) of this size touches anything solid. Only its outline is checked, one
 * pixel apart: bodies move a pixel at a time, so nothing gets inside without crossing it.
 */
export const touches = (world: World, x: number, y: number, width: number, height: number) => {
  const right = x + width - 0.01;
  const bottom = y + height - 0.01;
  for (let dx = 0; dx < width; dx++) {
    if (world.solidAt(x + dx, y) || world.solidAt(x + dx, bottom)) return true;
  }
  if (world.solidAt(right, y) || world.solidAt(right, bottom)) return true;
  for (let dy = 1; dy < height; dy++) {
    if (world.solidAt(x, y + dy) || world.solidAt(right, y + dy)) return true;
  }
  return false;
};

/** A source of worlds. `world` is asked again whenever the view moves or `watch` reports a change. */
export interface WorldSource {
  world(view: Rect): World;
  /** Calls back when the world changed (the page's content or layout). Returns the way to stop. */
  watch?(changed: () => void): () => void;
  /** The grid last read, when the source has one: for drawing the ground while setting up a page. */
  grid?(): Grid | undefined;
  /** The opaque layers stuck to the screen (a sticky header), screen pixels, as last read. */
  covers?(): readonly Rect[];
}

/**
 * The nearest place a box of this size fits, from (x, y): upwards first (a body inside a box ends
 * on top of it), then a little sideways, then a little downwards (out of a ceiling), a pixel
 * further each round. Undefined when there is
 * no room within reach: the body is buried and must be put somewhere else.
 */
export const freePlace = (
  world: World,
  width: number,
  height: number,
  x: number,
  y: number,
  reach = 400,
  aside = 60,
  below = 24,
): { x: number; y: number } | undefined => {
  if (!touches(world, x, y, width, height)) return { x, y };
  for (let d = 1; d <= reach; d++) {
    if (!touches(world, x, y - d, width, height)) return { x, y: y - d };
    if (d > aside) continue;
    if (!touches(world, x + d, y, width, height)) return { x: x + d, y };
    if (!touches(world, x - d, y, width, height)) return { x: x - d, y };
    if (d <= below && !touches(world, x, y + d, width, height)) return { x, y: y + d };
  }
  return undefined;
};
