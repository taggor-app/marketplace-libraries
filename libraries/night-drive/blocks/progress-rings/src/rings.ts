/**
 * The arithmetic of the progress rings, pure: how far each ring goes, the radius of
 * each one, the overall progress and which ring is highlighted. No DOM, so the tests read numbers.
 */
import { shareOf } from "../../../shared/numbers";

/** One ring: a value on its way to a goal. */
export interface Ring {
  readonly label: string;
  readonly value: number;
  readonly max: number;
}

/** The radius of the outer ring and the distance between two rings, in view box units. */
export const OUTER = 88;
export const STEP = 22;

/**
 * The radius of a ring.
 *
 * @param index - 0 for the outer ring, then inwards.
 * @returns The radius in view box units.
 */
export const radius = (index: number): number => OUTER - index * STEP;

/**
 * The progress of all rings together.
 *
 * @param rings - The rings.
 * @returns The mean of their shares as a whole percentage, 0 to 100; 0 without rings.
 */
export const overall = (rings: readonly Ring[]): number =>
  rings.length === 0
    ? 0
    : Math.round(
        (rings.reduce((sum, ring) => sum + shareOf(ring.value, 0, ring.max), 0) / rings.length) *
          100,
      );
