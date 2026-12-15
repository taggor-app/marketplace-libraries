/**
 * The relief of the page: where something can rest and where something can hang, read from the
 * grid once per reading.
 *
 * - A **rest** is the top of a solid column of cells with air above: the top of a box, the top of
 *   a border, the top of every glyph. Rests in neighboring columns at about the same height are
 *   linked into a **ledge**, so a heading's letter `T` is one ledge along its bar, and a rounded
 *   corner keeps its rests linked down the curve until it turns too steep.
 * - An **underside** is a flat run of cells with air below (the bottom of a box, the foot of a
 *   bold letter): icicles hang from them.
 *
 * Every rest knows the air above it (`room`), so snow never grows into the line above, and ledges
 * are filed in bands of the page, so a frame only looks at the ones near the view.
 *
 * Every rest and underside also knows its **anchor**: the box or the word it is part of. When the
 * page is read again, what lies on a rest follows its anchor to wherever the layout moved it.
 */
import { mix2, smoothstep } from "../core/numbers";
import type { Grid } from "./grid";

/** Rests in neighboring columns whose heights differ by at most this are one ledge, px. */
export const LINK_PX = 6;
/** The most air above a rest worth counting, px. */
export const ROOM_CAP_PX = 96;
/** The shortest underside icicles hang from, px. */
export const UNDERSIDE_MIN_PX = 10;
/** The thinnest solid that feeds icicles from the snow on top of it, px. */
export const FEEDER_THICKNESS = 6;
/** How far up a rest looks for open sky, px. */
export const SKY_PX = 96;
/** How far along a ledge the shelter of what is above evens out, px to each side. */
const SHELTER_PX = 28;
/** What is above shelters a rest fully up to this far, px, and not at all from this far. */
const SHELTER_NEAR = 16;
const SHELTER_FAR = 56;
/** Height of the bands ledges are filed in, px. */
const BAND_PX = 256;

/** Something on the page that rests belong to: a box, or a word of text. */
export interface Anchor {
  /** The element of a box, or the text node of a word. */
  readonly key: object;
  /** For a word, where it starts in its text node; -1 for a box. */
  readonly part: number;
  /** Where it is, in page pixels. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** The font size of a word, px; 0 for a box. */
  readonly font: number;
}

/** The anchors of a reading, and for every cell of its grid the anchor it belongs to. */
export interface Anchored {
  readonly anchors: readonly Anchor[];
  /** One number per cell: an index into `anchors` plus one, or 0 for none. */
  readonly plane: Uint32Array;
}

const keyIds = new WeakMap<object, number>();
let nextKeyId = 1;

const keyId = (key: object): number => {
  let id = keyIds.get(key);
  if (id === undefined) {
    id = nextKeyId++;
    keyIds.set(key, id);
  }
  return id;
};

/** How many parts of one key get distinct numbers: more than any text node has words. */
const PARTS = 2 ** 21;

/** A number of its own for every anchor, the same from one reading of the page to the next. */
const anchorKey = (anchor: Anchor): number =>
  keyId(anchor.key) * PARTS + ((anchor.part + 1) % PARTS);

/** A number for an anchor, well mixed, that stays the same from one reading to the next. */
export const anchorId = (anchor: Anchor): number => mix2(keyId(anchor.key), anchor.part);

/** A flat run of solid cells with air below, as measured on the grid. */
interface Hang {
  /** The row of the solid cells, and the first and last column. */
  readonly row: number;
  readonly from: number;
  readonly to: number;
  /** Air below, px. */
  readonly below: number;
  /** The rest on top of the solid above its middle: snow melting there feeds the icicles. */
  readonly feeder: number;
}

/** A flat run of solid cells with air below, that icicles hang from. */
export interface Underside extends Hang {
  /** The anchor it is part of, or -1. */
  readonly anchor: number;
}

/** Everything a relief measures on a grid; the same for two grids alike cell for cell. */
interface Survey {
  readonly count: number;
  readonly column: Int32Array;
  readonly row: Int32Array;
  readonly first: Int32Array;
  readonly leftOf: Int32Array;
  readonly rightOf: Int32Array;
  readonly room: Float32Array;
  readonly open: Uint8Array;
  readonly sky: Float32Array;
  readonly air: Float32Array;
  readonly flatness: Float32Array;
  readonly ledgeOf: Int32Array;
  readonly ledgeStart: Int32Array;
  readonly ledgeEnd: Int32Array;
  readonly floor: Uint8Array;
  readonly along: Int32Array;
  readonly hangs: readonly Hang[];
  /** Ledges and hangs filed under the bands of the page they reach into. */
  readonly ledgeBands: Map<number, number[]>;
  readonly hangBands: Map<number, number[]>;
}

/** The cells of a grid four at a time, when its rows line up on whole words. */
const wordsOf = (grid: Grid): Uint32Array | undefined => {
  const { cells, columns } = grid;
  if ((columns & 3) !== 0 || (cells.byteOffset & 3) !== 0 || (cells.length & 3) !== 0) {
    return undefined;
  }
  return new Uint32Array(cells.buffer, cells.byteOffset, cells.length >> 2);
};

/** Whether two grids are the same, cell for cell. */
export const sameCells = (a: Grid, b: Grid): boolean => {
  if (a === b) return true;
  if (a.columns !== b.columns || a.rows !== b.rows || a.cell !== b.cell) return false;
  if (a.left !== b.left || a.top !== b.top) return false;
  const x = wordsOf(a) ?? a.cells;
  const y = wordsOf(b) ?? b.cells;
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
};

/** A list of whole numbers that grows as it is added to. */
class Numbers {
  values = new Int32Array(4096);
  length = 0;

  add(value: number): void {
    if (this.length === this.values.length) {
      const grown = new Int32Array(this.values.length * 2);
      grown.set(this.values);
      this.values = grown;
    }
    this.values[this.length++] = value;
  }
}

/**
 * Where solid meets air from above and from below, in the order of the page (row by row): the
 * cells that start a solid column (rests) and the cells that end one (hangs). Rows are compared
 * four cells at a time, so the long stretches where nothing changes cost next to nothing.
 */
const edges = (grid: Grid): { rests: Numbers; hangs: Numbers } => {
  const { cells, columns } = grid;
  const rests = new Numbers();
  const hangs = new Numbers();
  const visit = (i: number) => {
    const here = cells[i]!;
    if (here === cells[i - columns]!) return;
    if (here === 1) rests.add(i);
    else hangs.add(i - columns);
  };
  const words = wordsOf(grid);
  if (words === undefined) {
    for (let i = columns; i < cells.length; i++) visit(i);
    return { rests, hangs };
  }
  const step = columns >> 2;
  for (let w = step; w < words.length; w++) {
    if (words[w] === words[w - step]) continue;
    const i = w << 2;
    visit(i);
    visit(i + 1);
    visit(i + 2);
    visit(i + 3);
  }
  return { rests, hangs };
};

/**
 * Sorts cells by column, keeping the order of the page within each: where each column starts,
 * and the rows.
 */
const byColumn = (list: Numbers, columns: number): { first: Int32Array; row: Int32Array } => {
  const first = new Int32Array(columns + 1);
  const { values, length } = list;
  for (let n = 0; n < length; n++) first[(values[n]! % columns) + 1]!++;
  for (let c = 0; c < columns; c++) first[c + 1]! += first[c]!;
  const fill = first.slice(0, columns);
  const row = new Int32Array(length);
  for (let n = 0; n < length; n++) {
    const cell = values[n]!;
    const c = cell % columns;
    row[fill[c]!++] = (cell - c) / columns;
  }
  return { first, row };
};

/** The first of a column's rests at or below a row, among those from `from` to `to`. */
const firstAt = (rows: Int32Array, from: number, to: number, row: number): number => {
  let low = from;
  let high = to;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (rows[mid]! < row) low = mid + 1;
    else high = mid;
  }
  return low;
};

const nearestRest = (
  first: Int32Array,
  rows: Int32Array,
  column: number,
  row: number,
  reach: number,
): number => {
  const to = first[column + 1]!;
  let best = -1;
  let distance = reach + 1;
  for (let k = firstAt(rows, first[column]!, to, row - reach); k < to; k++) {
    if (rows[k]! > row + reach) break;
    const d = Math.abs(rows[k]! - row);
    if (d < distance) {
      distance = d;
      best = k;
    }
  }
  return best;
};

const file = (bands: Map<number, number[]>, top: number, bottom: number, index: number) => {
  for (let band = Math.floor(top / BAND_PX); band <= Math.floor(bottom / BAND_PX); band++) {
    const list = bands.get(band);
    if (list === undefined) bands.set(band, [index]);
    else list.push(index);
  }
};

/** Measures a grid: its rests, how they link into ledges, the air above them, and its hangs. */
const measure = (grid: Grid): Survey => {
  const { columns, rows, cells, cell } = grid;
  const found = edges(grid);

  // Rests, sorted by column and then by row.
  const { first, row } = byColumn(found.rests, columns);
  const count = row.length;
  const column = new Int32Array(count);
  for (let c = 0; c < columns; c++) column.fill(c, first[c]!, first[c + 1]!);

  // Air above each rest: up to the foot of the solid above it in its column.
  const feet = byColumn(found.hangs, columns);
  const sky = Math.ceil(SKY_PX / cell);
  const room = new Float32Array(count);
  const open = new Uint8Array(count);
  for (let c = 0; c < columns; c++) {
    let foot = feet.first[c]!;
    const feetEnd = feet.first[c + 1]!;
    let above = -1;
    for (let i = first[c]!; i < first[c + 1]!; i++) {
      const r = row[i]!;
      while (foot < feetEnd && feet.row[foot]! < r) above = feet.row[foot++]!;
      // The top of the page is open sky.
      const air = above < 0 ? Infinity : r - above - 1;
      room[i] = Math.min(ROOM_CAP_PX, air * cell);
      open[i] = air >= sky ? 1 : 0;
    }
  }

  // Links: each rest to the nearest rest of the next column within reach, both ways.
  const leftOf = new Int32Array(count).fill(-1);
  const rightOf = new Int32Array(count).fill(-1);
  const reach = Math.max(1, Math.round(LINK_PX / cell));
  for (let c = 0; c + 1 < columns; c++) {
    const nextEnd = first[c + 2]!;
    let from = first[c + 1]!;
    for (let i = first[c]!; i < first[c + 1]!; i++) {
      const r = row[i]!;
      while (from < nextEnd && row[from]! < r - reach) from++;
      let j = -1;
      let distance = reach + 1;
      for (let k = from; k < nextEnd && row[k]! <= r + reach; k++) {
        const d = Math.abs(row[k]! - r);
        if (d < distance) {
          distance = d;
          j = k;
        }
      }
      if (j < 0) continue;
      const previous = leftOf[j]!;
      if (previous >= 0 && Math.abs(row[previous]! - row[j]!) <= distance) continue;
      if (previous >= 0) rightOf[previous] = -1;
      leftOf[j] = i;
      rightOf[i] = j;
    }
  }

  // Flatness: how steeply the surface climbs to either neighbor.
  const flatness = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const left = leftOf[i]!;
    const right = rightOf[i]!;
    const rise = Math.max(
      left >= 0 ? Math.abs(row[left]! - row[i]!) : 0,
      right >= 0 ? Math.abs(row[right]! - row[i]!) : 0,
    );
    flatness[i] = 1 - smoothstep(0.9, 2.2, rise);
  }

  // Ledges: chains of linked rests, each filed under the bands it spans.
  const ledgeOf = new Int32Array(count).fill(-1);
  const along = new Int32Array(count);
  const starts = new Numbers();
  const ends = new Numbers();
  const ledgeBands = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    if (leftOf[i] !== -1) continue;
    const ledge = starts.length;
    let top = row[i]!;
    let bottom = top;
    let last = i;
    let place = 0;
    for (let at = i; at >= 0; at = rightOf[at]!) {
      ledgeOf[at] = ledge;
      along[at] = place++;
      const r = row[at]!;
      if (r < top) top = r;
      if (r > bottom) bottom = r;
      last = at;
    }
    starts.add(i);
    ends.add(last);
    file(ledgeBands, grid.top + top * cell, grid.top + bottom * cell, ledge);
  }
  const ledgeStart = starts.values.slice(0, starts.length);
  const ledgeEnd = ends.values.slice(0, ends.length);

  // The sky each rest sees and the air above it, evened out along its ledge.
  const seen = new Float32Array(count);
  const air = new Float32Array(count);
  const within = Math.max(1, Math.round(SHELTER_PX / cell));
  const sums: number[] = [];
  const rooms: number[] = [];
  for (let ledge = 0; ledge < ledgeStart.length; ledge++) {
    const start = ledgeStart[ledge]!;
    sums.length = 0;
    rooms.length = 0;
    let sum = 0;
    let total = 0;
    for (let at = start; at >= 0; at = rightOf[at]!) {
      sum += Math.max(open[at]!, smoothstep(SHELTER_NEAR, SHELTER_FAR, room[at]!));
      total += room[at]!;
      sums.push(sum);
      rooms.push(total);
    }
    const length = sums.length;
    let place = 0;
    for (let at = start; at >= 0; at = rightOf[at]!, place++) {
      const from = Math.max(0, place - within);
      const to = Math.min(length - 1, place + within);
      const over = to - from + 1;
      seen[at] = (sums[to]! - (from > 0 ? sums[from - 1]! : 0)) / over;
      air[at] = (rooms[to]! - (from > 0 ? rooms[from - 1]! : 0)) / over;
    }
  }

  // Floors: a wall rises at both ends, as inside a frame or the bowl of a letter.
  const floor = new Uint8Array(ledgeStart.length);
  for (let ledge = 0; ledge < floor.length; ledge++) {
    const start = ledgeStart[ledge]!;
    const end = ledgeEnd[ledge]!;
    if (
      grid.solidCell(column[start]! - 1, row[start]! - 1) &&
      grid.solidCell(column[end]! + 1, row[end]! - 1)
    ) {
      floor[ledge] = 1;
    }
  }

  // Hangs: flat runs of solid cells with air below, long enough for icicles.
  const hangs: Hang[] = [];
  const hangBands = new Map<number, number[]>();
  const shortest = Math.ceil(UNDERSIDE_MIN_PX / cell);
  const deep = Math.ceil(ROOM_CAP_PX / cell);
  const under = found.hangs;
  for (let n = 0; n < under.length;) {
    const start = under.values[n]!;
    const from = start % columns;
    const r = (start - from) / columns;
    let length = 1;
    while (
      n + length < under.length &&
      under.values[n + length] === start + length &&
      from + length < columns
    ) {
      length++;
    }
    n += length;
    const to = from + length - 1;
    if (length < shortest) continue;
    const below = (r + 1) * columns;
    // Walls at both ends below it: the inside of a box, not an eave.
    if (
      from > 0 &&
      to + 1 < columns &&
      cells[below + from - 1] === 1 &&
      cells[below + to + 1] === 1
    ) {
      continue;
    }
    const middle = (from + to) >> 1;
    let gap = 0;
    while (gap < deep && r + 1 + gap < rows && cells[(r + 1 + gap) * columns + middle] === 0) gap++;
    // The rest on top of the solid this hangs from: the last of its column at or above it.
    const top = firstAt(row, first[middle]!, first[middle + 1]!, r + 1) - 1;
    const thick = top >= first[middle]! ? (r - row[top]! + 1) * cell : 0;
    const index = hangs.length;
    hangs.push({
      row: r,
      from,
      to,
      below: gap * cell,
      // A thin line (a border) holds no snow to feed icicles: only a solid body does.
      feeder: thick >= FEEDER_THICKNESS ? top : -1,
    });
    const y = grid.top + (r + 1) * cell;
    file(hangBands, y, y, index);
  }

  return {
    count,
    column,
    row,
    first,
    leftOf,
    rightOf,
    room,
    open,
    sky: seen,
    air,
    flatness,
    ledgeOf,
    ledgeStart,
    ledgeEnd,
    floor,
    along,
    hangs,
    ledgeBands,
    hangBands,
  };
};

export class Relief {
  readonly cell: number;
  readonly left: number;
  readonly top: number;
  readonly columns: number;
  /** How many rests there are. */
  readonly count: number;
  /** The column and row of each rest (the row of its top solid cell), sorted by column then row. */
  readonly column: Int32Array;
  readonly row: Int32Array;
  /** Where each column's rests start: rests of column c are first[c] to first[c + 1] - 1. */
  readonly first: Int32Array;
  /** The rest linked on each side, or -1 at the end of a ledge. */
  readonly leftOf: Int32Array;
  readonly rightOf: Int32Array;
  /** Air above each rest, px, up to ROOM_CAP_PX. */
  readonly room: Float32Array;
  /** 1 where a rest has open sky above (nothing solid up to SKY_PX), 0 where it is sheltered. */
  readonly open: Uint8Array;
  /**
   * How much of the sky each rest sees, 0 to 1: full with nothing above or with what is above far
   * off, and evened out along its ledge, so the words of a line above cast one soft shelter on
   * the ledge below instead of a shadow for every letter.
   */
  readonly sky: Float32Array;
  /**
   * The air above each rest evened out along its ledge the same way, px: the letters of a line
   * above do not notch the snow below them one by one.
   */
  readonly air: Float32Array;
  /** How flat each rest is, 1 (level) to 0 (too steep for snow to lie on). */
  readonly flatness: Float32Array;
  /** The ledge of each rest, and each ledge's leftmost and rightmost rest. */
  readonly ledgeOf: Int32Array;
  readonly ledgeStart: Int32Array;
  readonly ledgeEnd: Int32Array;
  /**
   * 1 for a ledge that is a floor: walls rise at both its ends (the inside of a frame, the bowl
   * of a letter). Weather lies on top of things, not inside them.
   */
  readonly floor: Uint8Array;
  /** Each rest's place along its ledge, from 0 at the leftmost. */
  readonly along: Int32Array;
  /** What the rests belong to, and the anchor of each rest (-1 for none). */
  readonly anchors: readonly Anchor[];
  readonly anchorOf: Int32Array;
  /** The font size of the glyph a rest tops, px; 0 on a box. */
  readonly font: Float32Array;
  /** Each underside: its row (the row of the solid cells), first and last column, air below (px). */
  readonly undersides: Underside[];
  readonly #survey: Survey;
  /** Marks of the last listing, so a ledge spanning several bands is listed once. */
  readonly #ledgeMarks: Uint32Array;
  readonly #underMarks: Uint32Array;
  #mark = 0;
  #found: Map<number, number> | undefined;

  /**
   * The relief of a grid. With `like`, the relief of an earlier reading: when its grid was the
   * same cell for cell, nothing is measured again, and only the anchors are taken anew.
   */
  constructor(
    readonly grid: Grid,
    anchored?: Anchored,
    like?: Relief,
  ) {
    const { columns, cell } = grid;
    this.cell = cell;
    this.left = grid.left;
    this.top = grid.top;
    this.columns = columns;
    const survey = like !== undefined && sameCells(like.grid, grid) ? like.#survey : measure(grid);
    this.#survey = survey;
    this.count = survey.count;
    this.column = survey.column;
    this.row = survey.row;
    this.first = survey.first;
    this.leftOf = survey.leftOf;
    this.rightOf = survey.rightOf;
    this.room = survey.room;
    this.open = survey.open;
    this.sky = survey.sky;
    this.air = survey.air;
    this.flatness = survey.flatness;
    this.ledgeOf = survey.ledgeOf;
    this.ledgeStart = survey.ledgeStart;
    this.ledgeEnd = survey.ledgeEnd;
    this.floor = survey.floor;
    this.along = survey.along;
    this.#ledgeMarks = new Uint32Array(survey.ledgeStart.length);
    this.#underMarks = new Uint32Array(survey.hangs.length);

    // What each rest and each underside belongs to.
    const count = survey.count;
    this.anchors = anchored?.anchors ?? [];
    this.anchorOf = new Int32Array(count).fill(-1);
    this.font = new Float32Array(count);
    if (anchored !== undefined) {
      const { plane, anchors } = anchored;
      for (let i = 0; i < count; i++) {
        const anchor = plane[this.row[i]! * columns + this.column[i]!]! - 1;
        this.anchorOf[i] = anchor;
        if (anchor >= 0) this.font[i] = anchors[anchor]!.font;
      }
    }
    this.undersides = survey.hangs.map((hang) => ({
      ...hang,
      anchor:
        anchored === undefined
          ? -1
          : anchored.plane[hang.row * columns + ((hang.from + hang.to) >> 1)]! - 1,
    }));
  }

  /** Whether this relief and another were measured once for both: their rests are the same. */
  shares(other: Relief): boolean {
    return this.#survey === other.#survey;
  }

  /** The anchor of this relief with the same key and part as another reading's, or -1. */
  find(anchor: Anchor): number {
    if (this.#found === undefined) {
      this.#found = new Map();
      for (let index = 0; index < this.anchors.length; index++) {
        this.#found.set(anchorKey(this.anchors[index]!), index);
      }
    }
    return this.#found.get(anchorKey(anchor)) ?? -1;
  }

  /** How many rests a ledge has. */
  lengthOf(ledge: number): number {
    return this.along[this.ledgeEnd[ledge]!]! + 1;
  }

  /** Whether a ledge is flat: its ends at the same height, give or take a cell. */
  flat(ledge: number): boolean {
    return Math.abs(this.row[this.ledgeStart[ledge]!]! - this.row[this.ledgeEnd[ledge]!]!) <= 1;
  }

  /** The page x of a rest's center. */
  x(index: number): number {
    return this.left + (this.column[index]! + 0.5) * this.cell;
  }

  /** The page y of a rest: the top edge of its solid cell. */
  y(index: number): number {
    return this.top + this.row[index]! * this.cell;
  }

  /** The rest of a column nearest a row, within `reach` rows; -1 when there is none. */
  nearest(column: number, row: number, reach: number): number {
    if (column < 0 || column >= this.columns) return -1;
    return nearestRest(this.first, this.row, column, row, reach);
  }

  /** The first rest of a column at or below a row, or the column's end. */
  firstFrom(column: number, row: number): number {
    if (column < 0 || column >= this.columns) return -1;
    return firstAt(this.row, this.first[column]!, this.first[column + 1]!, row);
  }

  /** The end of a column's rests (one past its last). */
  columnEnd(column: number): number {
    return column < 0 || column >= this.columns ? -1 : this.first[column + 1]!;
  }

  /** The ledges that reach into a stretch of the page, from top to bottom in page px. */
  ledgesIn(top: number, bottom: number, out: number[] = []): number[] {
    return this.#collect(this.#survey.ledgeBands, this.#ledgeMarks, top, bottom, out);
  }

  /** The undersides in a stretch of the page. */
  undersidesIn(top: number, bottom: number, out: number[] = []): number[] {
    return this.#collect(this.#survey.hangBands, this.#underMarks, top, bottom, out);
  }

  #collect(
    bands: Map<number, number[]>,
    marks: Uint32Array,
    top: number,
    bottom: number,
    out: number[],
  ) {
    out.length = 0;
    const mark = ++this.#mark;
    for (let band = Math.floor(top / BAND_PX); band <= Math.floor(bottom / BAND_PX); band++) {
      for (const index of bands.get(band) ?? []) {
        if (marks[index] === mark) continue;
        marks[index] = mark;
        out.push(index);
      }
    }
    return out;
  }
}

/**
 * Amounts kept per rest (snow, water), carried to the rests of a new reading. Each goes with its
 * anchor: the same box or word, wherever the layout moved it, at the same place on it (in
 * proportion, when its size changed). What has no anchor stays where it was on the page. It lands
 * on the rest of its column nearest that height, within LINK_PX; where there is none (the box is
 * gone, the word was rewritten) it is gone too.
 */
export const carry = (from: Relief, amounts: Float32Array, to: Relief): Float32Array => {
  const out = new Float32Array(to.count);
  const reach = Math.max(1, Math.round(LINK_PX / to.cell));
  /** Where each anchor of the old reading is in the new one: -2 not looked up yet, -1 gone. */
  const moved = new Int32Array(from.anchors.length).fill(-2);
  for (let i = 0; i < from.count; i++) {
    const amount = amounts[i]!;
    if (amount <= 0) continue;
    let x = from.x(i);
    let y = from.y(i);
    const anchor = from.anchorOf[i]!;
    if (anchor >= 0) {
      const before = from.anchors[anchor]!;
      if (moved[anchor] === -2) moved[anchor] = to.find(before);
      const index = moved[anchor]!;
      if (index < 0) continue;
      const after = to.anchors[index]!;
      const sx = before.width > 0 ? after.width / before.width : 1;
      const sy = before.height > 0 ? after.height / before.height : 1;
      x = after.x + (x - before.x) * sx;
      y = after.y + (y - before.y) * sy;
    }
    const column = Math.floor((x - to.left) / to.cell);
    const row = Math.round((y - to.top) / to.cell);
    const j = to.nearest(column, row, reach);
    if (j >= 0) out[j] = Math.max(out[j]!, amount);
  }
  // A move by a fraction of a cell can leave a column out: it takes after its neighbors.
  for (let j = 0; j < to.count; j++) {
    if (out[j]! > 0) continue;
    const left = to.leftOf[j]!;
    const right = to.rightOf[j]!;
    if (left >= 0 && right >= 0 && out[left]! > 0 && out[right]! > 0) {
      out[j] = (out[left]! + out[right]!) / 2;
    }
  }
  return out;
};
