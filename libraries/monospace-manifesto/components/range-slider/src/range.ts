/**
 * The arithmetic of the range slider, pure: the tick marks. No DOM, so the tests read numbers.
 */

/** The most tick marks under the track. */
export const MAX_TICKS = 21;

/**
 * How many tick marks the scale shows.
 *
 * @param min - Start of the scale.
 * @param max - End of the scale.
 * @param step - Distance between two values.
 * @returns One tick per value when they fit in `MAX_TICKS`, else 11 (one every tenth).
 */
export const tickCount = (min: number, max: number, step: number): number => {
  if (!(max > min)) return 2;
  const values = Math.round((max - min) / (step > 0 ? step : 1)) + 1;
  return values >= 2 && values <= MAX_TICKS ? values : 11;
};

/**
 * Whether a tick is lit: the value reached it.
 *
 * @param at - The tick's index, from 0.
 * @param count - How many ticks there are.
 * @param reached - The value's share of the scale.
 * @returns True for every tick at or before the value.
 */
export const isLit = (at: number, count: number, reached: number): boolean =>
  count > 1 && at / (count - 1) <= reached + 1e-9;
