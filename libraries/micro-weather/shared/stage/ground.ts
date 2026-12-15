/**
 * What lies on the page: the relief read from it, the snow on its rests and the water in its
 * puddles. Snow and rain share it, so rain lands on the snow and snow on a puddle. A new reading
 * carries both to the new rests.
 */
import { carry, type Relief } from "../page/relief";
import { Snowpack } from "../weather/snowpack";

/**
 * Amounts per rest on a new reading: as they were when nothing on the page moved, carried with
 * their anchors otherwise.
 */
const follow = (from: Relief, amounts: Float32Array, to: Relief): Float32Array =>
  to.shares(from) ? amounts.slice() : carry(from, amounts, to);

/** The deepest anything lies on a rest, px: how far above a rest a falling thing looks for it. */
const DEEPEST = 48;

export class Ground {
  readonly snow: Snowpack;
  /** Water on each rest, px deep. */
  readonly water: Float32Array;

  readonly #unmoved: boolean;

  constructor(
    readonly relief: Relief,
    before?: Ground,
  ) {
    this.#unmoved = before !== undefined && relief.shares(before.relief);
    this.snow = new Snowpack(
      relief,
      before === undefined ? undefined : follow(before.relief, before.snow.depth, relief),
    );
    this.water =
      before === undefined
        ? new Float32Array(relief.count)
        : follow(before.relief, before.water, relief);
  }

  /** Whether nothing moved since the ground before: every rest is where it was. */
  get unmoved(): boolean {
    return this.#unmoved;
  }

  /** The page y of the top of whatever lies on a rest. */
  topOf(rest: number): number {
    return this.relief.y(rest) - this.snow.depth[rest]! - this.water[rest]!;
  }

  /**
   * Where something falling straight down from `from` to `to` (page y) at page x first meets what
   * lies on the page: the rest it lands on, or -1.
   */
  landing(x: number, from: number, to: number): number {
    const relief = this.relief;
    const column = Math.floor((x - relief.left) / relief.cell);
    if (column < 0 || column >= relief.columns) return -1;
    const end = relief.columnEnd(column);
    const start = relief.firstFrom(column, Math.floor((from - relief.top) / relief.cell));
    // Snow lying on a rest just below `from` may already reach above it: look a little earlier.
    let k = start;
    while (k > relief.first[column]! && relief.y(k - 1) > from - DEEPEST) k--;
    for (; k < end; k++) {
      const top = this.topOf(k);
      if (top < from - 0.01) continue;
      if (top <= to) return k;
      if (relief.y(k) - DEEPEST > to) break;
    }
    return -1;
  }
}
