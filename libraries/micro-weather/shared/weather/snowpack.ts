/**
 * Snow lying on the page: a depth for every rest of the relief, in px, piled up above the rest
 * into the air (never over what it rests on).
 *
 * - Snow holds a steep slope (REPOSE), as real snow does; where it would be steeper it slides
 *   down to the lower neighbor, so it settles in loaves along flat tops and slips off the curve
 *   of an `O` or a rounded corner.
 * - At the end of a ledge it overhangs a little and the rest falls off (`spill`).
 * - It never fills more than a share of the air above its rest (ROOM_SHARE), so snow on a line of
 *   text never reaches the line above, and never deeper than the depth asked for.
 * - Small text stays bare, and larger text holds snow in proportion to its size.
 */
import { smoothstep } from "../core/numbers";
import type { Relief } from "../page/relief";

/** The steepest slope snow holds: px up per px across (about 63°). */
export const REPOSE = 2;
/** The deepest snow may lie at the end of a ledge, in cells' worth of REPOSE. */
const EDGE_HOLD = 0.8;
/** The share of the air above a rest that snow may fill. */
export const ROOM_SHARE = 0.4;
/** The most of the air right above one rest that snow may fill, whatever its neighbors have. */
export const ROOM_NEAR = 0.7;

/** The deepest snow a ledge holds, as a share of its width past NARROW px: the tops of body text hold none. */
const WIDTH_SHARE = 0.4;
const NARROW = 8;

/**
 * Text up to this size, px, stays bare, so body text is always easy to read; larger text holds
 * this share of what its size is over it (a 40 px heading about 5 px, a 96 px title the full
 * depth).
 */
const TEXT_BARE = 18;
const TEXT_SHARE = 0.22;

/** The share of its depth snow keeps under an overhang. */
const SHELTERED = 0.3;

/** Told where snow fell off the end of a ledge: page x and y, and how much. */
export type Spill = (x: number, y: number, amount: number, side: -1 | 1) => void;

export class Snowpack {
  readonly depth: Float32Array;

  constructor(
    readonly relief: Relief,
    depth?: Float32Array,
  ) {
    this.depth = depth ?? new Float32Array(relief.count);
  }

  /** The deepest snow a rest holds, px. */
  capOf(rest: number, deepest: number): number {
    const relief = this.relief;
    const ledge = relief.ledgeOf[rest]!;
    if (relief.floor[ledge] === 1) return 0;
    // Narrow ledges (the tops of small letters) hold only a dusting; steep ones hold none.
    const wide = Math.max(0, relief.lengthOf(ledge) * relief.cell - NARROW) * WIDTH_SHARE;
    // Under an overhang (a line of text above, the top of a box) it lies thinner.
    const shelter = SHELTERED + (1 - SHELTERED) * relief.sky[rest]!;
    const font = relief.font[rest]!;
    const glyph = font > 0 ? Math.max(0, font - TEXT_BARE) * TEXT_SHARE : Infinity;
    return Math.max(
      0,
      Math.min(
        deepest,
        // A share of the air above, evened out along the ledge, and never close to what is
        // right above this rest.
        Math.min(relief.air[rest]! * ROOM_SHARE, relief.room[rest]! * ROOM_NEAR),
        wide,
        glyph,
      ) *
        relief.flatness[rest]! *
        shelter,
    );
  }

  /** The page y of the top of the snow on a rest. */
  topOf(rest: number): number {
    return this.relief.y(rest) - this.depth[rest]!;
  }

  /** How open a rest is to the sky, 0 to 1: snow falls less under an overhang. */
  exposure(rest: number): number {
    const relief = this.relief;
    return smoothstep(4, 48, relief.room[rest]!) * (0.2 + 0.8 * relief.sky[rest]!);
  }

  /** Adds snow to a rest, spread over its neighbors on the ledge. */
  add(rest: number, amount: number, deepest: number): void {
    const { leftOf, rightOf } = this.relief;
    const left = leftOf[rest]!;
    const right = rightOf[rest]!;
    const share = (left >= 0 ? 0.25 : 0) + (right >= 0 ? 0.25 : 0);
    this.#put(rest, amount * (1 - share), deepest);
    if (left >= 0) this.#put(left, amount * 0.25, deepest);
    if (right >= 0) this.#put(right, amount * 0.25, deepest);
  }

  #put(rest: number, amount: number, deepest: number) {
    this.depth[rest] = Math.min(this.capOf(rest, deepest), this.depth[rest]! + amount);
  }

  /** Snow falling evenly over a ledge: `amount` px on open ground, less under overhangs. */
  fall(ledge: number, amount: number, deepest: number): void {
    const { rightOf, ledgeStart } = this.relief;
    for (let rest = ledgeStart[ledge]!; rest >= 0; rest = rightOf[rest]!) {
      this.#put(rest, amount * this.exposure(rest), deepest);
    }
  }

  /**
   * One step of settling along a ledge: snow steeper than REPOSE slides toward the lower side
   * (`rate`: the share of the excess that moves, 0 to 1), and what overhangs the ends falls off.
   * `reverse` walks right to left, so alternating steps keep the snow from drifting one way.
   */
  slump(ledge: number, deepest: number, rate: number, reverse = false, spill?: Spill): void {
    const relief = this.relief;
    const { leftOf, rightOf, ledgeStart, ledgeEnd } = relief;
    const depth = this.depth;
    const slope = REPOSE * relief.cell;
    const first = reverse ? ledgeEnd[ledge]! : ledgeStart[ledge]!;
    const next = reverse ? leftOf : rightOf;
    for (let i = first; i >= 0; i = next[i]!) {
      const j = next[i]!;
      if (j < 0) break;
      const ti = relief.y(i) - depth[i]!;
      const tj = relief.y(j) - depth[j]!;
      // The higher top gives to the lower one, what it holds above the slope, as room allows.
      if (ti < tj - slope && depth[i]! > 0) {
        const move = Math.min(
          depth[i]!,
          (tj - ti - slope) * 0.5 * rate,
          Math.max(0, this.capOf(j, deepest) - depth[j]!),
        );
        depth[i] = depth[i]! - move;
        depth[j] = depth[j]! + move;
      } else if (tj < ti - slope && depth[j]! > 0) {
        const move = Math.min(
          depth[j]!,
          (ti - tj - slope) * 0.5 * rate,
          Math.max(0, this.capOf(i, deepest) - depth[i]!),
        );
        depth[j] = depth[j]! - move;
        depth[i] = depth[i]! + move;
      }
    }
    // The ends: past them the ledge drops away, and snow past the overhang falls.
    const hold = slope * EDGE_HOLD;
    for (const [end, side] of [
      [ledgeStart[ledge]!, -1],
      [ledgeEnd[ledge]!, 1],
    ] as const) {
      const extra = depth[end]! - hold;
      if (extra <= 0) continue;
      const lost = extra * 0.5 * rate;
      depth[end] = depth[end]! - lost;
      spill?.(relief.x(end) + (side * relief.cell) / 2, relief.y(end) - depth[end]!, lost, side);
    }
  }

  /**
   * Snow as it lies after a long, quiet snowfall: every rest of the ledge as full as it gets,
   * thin at the ends where it falls off, and nowhere steeper than snow holds. Worked out in one
   * pass each way along the ledge.
   */
  settle(ledge: number, deepest: number): void {
    const relief = this.relief;
    const { leftOf, rightOf, ledgeStart, ledgeEnd } = relief;
    const depth = this.depth;
    const slope = REPOSE * relief.cell;
    const start = ledgeStart[ledge]!;
    const end = ledgeEnd[ledge]!;
    for (let rest = start; rest >= 0; rest = rightOf[rest]!) {
      depth[rest] = this.capOf(rest, deepest);
    }
    const hold = slope * EDGE_HOLD;
    depth[start] = Math.min(depth[start]!, hold);
    depth[end] = Math.min(depth[end]!, hold);
    // The top of the snow on a rest is at most one slope above its neighbor's.
    for (const next of [rightOf, leftOf]) {
      let before = next === rightOf ? start : end;
      for (let rest = next[before]!; rest >= 0; rest = next[rest]!) {
        const highest = relief.y(before) - depth[before]! - slope;
        if (relief.y(rest) - depth[rest]! < highest) {
          depth[rest] = Math.max(0, relief.y(rest) - highest);
        }
        before = rest;
      }
    }
  }

  /**
   * Melts snow near a point: `amount` px at the point, less toward `radius`. Returns how much
   * melted, in px of depth summed over the rests.
   */
  meltNear(
    ledges: readonly number[],
    x: number,
    y: number,
    radius: number,
    amount: number,
  ): number {
    const relief = this.relief;
    const { rightOf, ledgeStart } = relief;
    let melted = 0;
    for (const ledge of ledges) {
      for (let rest = ledgeStart[ledge]!; rest >= 0; rest = rightOf[rest]!) {
        const depth = this.depth[rest]!;
        if (depth <= 0) continue;
        const distance = Math.hypot(relief.x(rest) - x, relief.y(rest) - depth / 2 - y);
        if (distance >= radius) continue;
        const loss = Math.min(depth, amount * (1 - distance / radius));
        this.depth[rest] = depth - loss;
        melted += loss;
      }
    }
    return melted;
  }

  /** Melts every rest of a ledge by `amount` px. */
  thaw(ledge: number, amount: number): void {
    const { rightOf, ledgeStart } = this.relief;
    for (let rest = ledgeStart[ledge]!; rest >= 0; rest = rightOf[rest]!) {
      this.depth[rest] = Math.max(0, this.depth[rest]! - amount);
    }
  }

  /**
   * A gust takes `share` of the snow off a ledge, the most exposed first. Calls `lifted` with
   * each rest and what it lost, for the spindrift.
   */
  blow(ledge: number, share: number, lifted?: (rest: number, amount: number) => void): void {
    const { rightOf, ledgeStart } = this.relief;
    for (let rest = ledgeStart[ledge]!; rest >= 0; rest = rightOf[rest]!) {
      const depth = this.depth[rest]!;
      if (depth <= 0.2) continue;
      const loss = depth * share * this.exposure(rest);
      this.depth[rest] = depth - loss;
      if (loss > 0) lifted?.(rest, loss);
    }
  }

  /** Total snow on a ledge, px of depth summed over its rests. */
  total(ledge: number): number {
    const { rightOf, ledgeStart } = this.relief;
    let sum = 0;
    for (let rest = ledgeStart[ledge]!; rest >= 0; rest = rightOf[rest]!) sum += this.depth[rest]!;
    return sum;
  }
}
