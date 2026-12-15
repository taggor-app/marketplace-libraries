/**
 * The page as a grid of cells, each solid or air, in page pixels. The reader paints what the
 * visitor sees into it; every phenomenon asks it the same question: is this point solid?
 */
import type { Rect, Shape } from "../core/shapes";

/** A grid of cells, each solid or air; points outside it are air. */
export class Grid {
  readonly cells: Uint8Array;
  readonly #spans: number[] = [];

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

  /**
   * A blank grid that covers `area`. Its columns come in fours (the last few may lie past the
   * area), so its rows can be compared a word at a time.
   */
  static covering(area: Rect, cell: number): Grid {
    return new Grid(
      area.x,
      area.y,
      Math.max(0, Math.ceil(area.width / cell / 4) * 4),
      Math.max(0, Math.ceil(area.height / cell)),
      cell,
    );
  }

  /** A grid drawn as text: `#` is solid, anything else is air. Used by tests. */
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

  /** Whether a cell is solid; cells outside the grid are air. */
  solidCell(column: number, row: number): boolean {
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return false;
    return this.cells[row * this.columns + column] === 1;
  }

  /** The column of a page x, and the row of a page y. */
  columnOf(x: number): number {
    return Math.floor((x - this.left) / this.cell);
  }

  rowOf(y: number): number {
    return Math.floor((y - this.top) / this.cell);
  }

  /**
   * Marks solid every cell whose center is inside the shape (and inside `clip`, when given), a row
   * at a time. With a `plane` (one number per cell), the cells it marks are also stamped `stamp`.
   */
  paint(shape: Shape, clip?: Rect, plane?: Uint32Array, stamp = 0): this {
    const { bounds } = shape;
    const cell = this.cell;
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
    if (right <= left || bottom <= top) return this;
    const r0 = Math.max(0, Math.floor((top - this.top) / cell));
    const r1 = Math.min(this.rows, Math.ceil((bottom - this.top) / cell));
    const spans = this.#spans;
    for (let r = r0; r < r1; r++) {
      const y = this.top + (r + 0.5) * cell;
      if (y < top || y >= bottom) continue;
      spans.length = 0;
      shape.spans(y, spans);
      for (let i = 0; i < spans.length; i += 2) {
        const from = Math.max(left, spans[i]!);
        const to = Math.min(right, spans[i + 1]!);
        // The cells whose centers lie in [from, to).
        const c0 = Math.max(0, Math.ceil((from - this.left) / cell - 0.5));
        const c1 = Math.min(this.columns, Math.ceil((to - this.left) / cell - 0.5));
        if (c1 <= c0) continue;
        const at = r * this.columns;
        this.cells.fill(1, at + c0, at + c1);
        plane?.fill(stamp, at + c0, at + c1);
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
