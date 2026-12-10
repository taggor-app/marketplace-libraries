/**
 * The arithmetic of the donut chart, pure: the total, each segment's share and where its
 * arc starts and ends on a ring whose length is 100. No DOM, so the tests read numbers.
 */
import { roundTo } from "../../../shared/numbers";

/** One slice of the donut. */
export interface Segment {
  readonly label: string;
  readonly value: number;
}

/** An arc of the ring, in units of a path whose `pathLength` is 100. */
export interface Arc {
  /** Where the arc starts, from the top, clockwise. */
  readonly start: number;
  /** How long the drawn stroke is (the round caps add to it on both ends). */
  readonly length: number;
}

const round = (value: number): number => roundTo(value, 2);

/** A value that counts: finite and above zero, else 0. */
const weight = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);

/**
 * The sum of the segments.
 *
 * @param segments - The slices.
 * @returns The total of the positive, finite values.
 */
export const total = (segments: readonly Segment[]): number =>
  segments.reduce((sum, segment) => sum + weight(segment.value), 0);

/**
 * A segment's share of the whole.
 *
 * @param value - The segment's value.
 * @param sum - The total of all segments.
 * @returns A whole percentage, 0 to 100; 0 when the total is 0.
 */
export const share = (value: number, sum: number): number =>
  sum > 0 ? Math.round((weight(value) / sum) * 100) : 0;

/**
 * The arc of each segment, one after the other around the ring.
 *
 * @param segments - The slices, in the order they are drawn.
 * @param gap - What to leave between two arcs, in ring units; it has to hold both round caps.
 * @returns One arc per segment; a slice smaller than the gap is drawn as a dot (length 0.01), so
 * it never vanishes, and a lone slice closes the ring.
 */
export const arcs = (segments: readonly Segment[], gap: number): Arc[] => {
  const sum = total(segments);
  const drawn = segments.filter((segment) => weight(segment.value) > 0).length;
  let from = 0;
  return segments.map((segment) => {
    const size = sum > 0 ? (weight(segment.value) / sum) * 100 : 0;
    const arc =
      drawn === 1 && size > 0
        ? { start: 0, length: 100 }
        : {
            start: round(from + gap / 2),
            length: size > 0 ? round(Math.max(0.01, size - gap)) : 0,
          };
    from += size;
    return arc;
  });
};
