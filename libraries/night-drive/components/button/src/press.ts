/**
 * The pure parts of the button: the phases it shows and the pull of the pointer.
 * No DOM, so the tests read values.
 */

/** What the button shows: at rest, working (a spinner) or done (a check). */
export const PHASES = ["idle", "busy", "done"] as const;

/** One of `PHASES`. */
export type Phase = (typeof PHASES)[number];

/** The farthest the button moves toward the pointer, in px. */
export const PULL_PX = 4;

/**
 * How far the button moves toward the pointer on one axis.
 *
 * @param offset - Where the pointer is from the button's center: -1 (one edge) to 1 (the other).
 * @returns A shift from `-PULL_PX` to `PULL_PX`, rounded to a tenth of a pixel.
 */
export const pull = (offset: number): number => {
  const shift = Math.round(Math.max(-1, Math.min(1, offset)) * PULL_PX * 10) / 10;
  return shift === 0 ? 0 : shift;
};
