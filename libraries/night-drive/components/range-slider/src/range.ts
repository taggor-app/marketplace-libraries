/**
 * The arithmetic of the range slider, pure: the tick marks and the lean of the value
 * bubble. No DOM, so the tests read numbers.
 */

/** The most tick marks under the track. */
export const MAX_TICKS = 21;

/** The farthest the bubble leans, in degrees. */
export const MAX_LEAN = 16;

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

/**
 * How far the value bubble leans after a move: it trails the thumb, so it tilts against the
 * direction of the drag, more for a faster move.
 *
 * @param delta - The change of value of the last move.
 * @param span - The length of the scale (`max - min`).
 * @returns Degrees from `-MAX_LEAN` to `MAX_LEAN`: negative (top to the left) for a move to the
 * right; 0 for no move or an empty scale.
 */
export const leanOf = (delta: number, span: number): number => {
  if (!(span > 0) || delta === 0) return 0;
  const strength = Math.min(1, 0.35 + (Math.abs(delta) / span) * 12);
  return Math.round(-Math.sign(delta) * strength * MAX_LEAN * 10) / 10;
};
