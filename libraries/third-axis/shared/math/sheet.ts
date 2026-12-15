/**
 * Packing for the page's one WebGL drawing buffer. Every body drawn in a frame gets its own
 * rectangle of the buffer; the whole frame is rendered first and the rectangles are copied out to
 * the bodies' canvases afterwards, which costs the browser one pass over the buffer instead of one
 * per body. Pure functions, no DOM.
 */

/** Where one drawing sits on a sheet, from the sheet's top-left corner, in buffer pixels. */
export interface TaCell {
  /** The drawing's index in the list that was packed. */
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One filling of the buffer. */
export interface TaSheet {
  readonly width: number;
  readonly height: number;
  readonly cells: readonly TaCell[];
}

/** The longest side of a sheet: bounds the buffer's memory. */
export const TA_SHEET_SIDE = 4096;

/** Pixels left between drawings, so one never bleeds into the next. */
const GUTTER = 2;

/**
 * Packs drawings onto as few sheets as they need, in rows of falling height.
 *
 * @param sizes - The drawings, in buffer pixels.
 * @param maxSide - The longest side a sheet may have; a larger drawing gets a sheet of its own.
 */
export const taPackSheets = (
  sizes: readonly { readonly width: number; readonly height: number }[],
  maxSide = TA_SHEET_SIDE,
): TaSheet[] => {
  const order = sizes
    .map((size, index) => ({
      index,
      width: Math.max(1, Math.ceil(size.width)),
      height: Math.max(1, Math.ceil(size.height)),
    }))
    .sort((a, b) => b.height - a.height || b.width - a.width || a.index - b.index);
  const area = order.reduce((sum, item) => sum + (item.width + GUTTER) * (item.height + GUTTER), 0);
  const widest = order.reduce((most, item) => Math.max(most, item.width), 0);
  // About as wide as tall keeps both sides, and so the buffer, small.
  const row = Math.max(widest, Math.min(maxSide, Math.ceil(Math.sqrt(area * 1.2) / 256) * 256));
  const sheets: TaSheet[] = [];
  let cells: TaCell[] = [];
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  let used = 0;
  const close = (): void => {
    if (cells.length > 0) sheets.push({ width: used, height: y + rowHeight, cells });
    cells = [];
    x = 0;
    y = 0;
    rowHeight = 0;
    used = 0;
  };
  for (const item of order) {
    if (x > 0 && x + item.width > row) {
      x = 0;
      y += rowHeight + GUTTER;
      rowHeight = 0;
    }
    if (cells.length > 0 && y + item.height > maxSide) close();
    cells.push({ index: item.index, x, y, width: item.width, height: item.height });
    x += item.width + GUTTER;
    used = Math.max(used, x - GUTTER);
    rowHeight = Math.max(rowHeight, item.height);
  }
  close();
  return sheets;
};
