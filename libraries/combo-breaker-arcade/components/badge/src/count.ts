/**
 * The pure part of the badge: what a count shows. No DOM, so the tests read values.
 */

/** The colors of a badge. */
export const TONES = ["neutral", "accent", "good", "warn", "bad"] as const;

/**
 * Whether a count goes past the most the badge shows.
 *
 * @param count - The count given.
 * @param max - The most shown as a number.
 * @returns True when the badge shows `max` with a plus instead of the count.
 */
export const isOver = (count: number, max: number): boolean => count > max;
