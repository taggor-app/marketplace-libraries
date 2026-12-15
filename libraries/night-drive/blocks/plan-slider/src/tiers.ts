/**
 * The pure parts of the plan slider: the tier shape, the stop the slider starts on and where a
 * stop sits on the track. No DOM, so the tests read values.
 */
import { clampIndex } from "../../../shared/numbers";

/** A tier as the `tiers` prop gives it: a stop of the slider. */
export interface Tier {
  readonly id: string;
  readonly name: string;
  /** The usage the tier covers, in the slider's unit. */
  readonly upTo: number;
  /** The price per month. */
  readonly price: number;
  /** What is included, one short line each. */
  readonly features?: readonly string[] | undefined;
}

/**
 * The stop the slider starts on.
 *
 * @param tiers - Every tier.
 * @param id - The id the page asked to start on, when it gave one.
 * @returns The stop of that tier; without an id, or with an unknown one, the second tier (the first
 * when there is only one).
 */
export const startIndex = (tiers: readonly Tier[], id: string | undefined): number => {
  const asked = id === undefined ? -1 : tiers.findIndex((tier) => tier.id === id);
  return asked >= 0 ? asked : clampIndex(1, tiers.length);
};

/**
 * Where a stop sits on the track.
 *
 * @param index - The stop.
 * @param count - How many tiers there are.
 * @returns A share from 0 (the first stop) to 1 (the last), 0 for a single tier.
 */
export const position = (index: number, count: number): number =>
  count > 1 ? clampIndex(index, count) / (count - 1) : 0;
