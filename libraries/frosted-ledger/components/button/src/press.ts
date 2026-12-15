/**
 * The pure parts of the button: the phases it shows.
 * No DOM, so the tests read values.
 */

/** What the button shows: at rest, working (a spinner) or done (a check). */
export const PHASES = ["idle", "busy", "done"] as const;

/** One of `PHASES`. */
export type Phase = (typeof PHASES)[number];
