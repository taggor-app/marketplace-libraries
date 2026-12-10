/**
 * The arithmetic of the radial gauge, pure: where a value sits on the scale and how much
 * of the dial that is. No DOM, so the tests read numbers.
 */

/** The degrees the dial's arc spans. */
export const SWEEP = 240;

/** How many ticks ring the dial. */
export const TICKS = 41;

/**
 * The dash length of the arc for a share of the scale, on a circle whose `pathLength` is 360.
 *
 * @param share - A share from 0 to 1.
 * @returns Degrees of arc, with two decimals.
 */
export const arcLength = (share: number): number => Math.round(share * SWEEP * 100) / 100;

/**
 * How many ticks are lit for a share of the scale.
 *
 * @param share - A share from 0 to 1.
 * @returns From 0 (nothing) to `TICKS` (the whole ring); the first tick lights with any value above
 * the start.
 */
export const litTicks = (share: number): number =>
  share <= 0 ? 0 : Math.min(TICKS, Math.floor(share * (TICKS - 1)) + 1);
