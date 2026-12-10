/**
 * The arithmetic of the countdown timer, pure: when it ends and what is left. No DOM and no
 * clock, so the tests read values.
 */

/** What is left until the end, by unit. */
export interface Left {
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  /** Whether the end has come. */
  readonly ended: boolean;
}

/** The units of the timer, from the largest. */
export const UNITS = ["days", "hours", "minutes", "seconds"] as const;

/** One of `UNITS`. */
export type Unit = (typeof UNITS)[number];

/**
 * The moment a countdown ends.
 *
 * @param until - An ISO date and time, like `2027-03-01T09:00:00-03:00` (without an offset it is
 * read in the visitor's time zone).
 * @returns The moment in ms since the epoch, or `undefined` for a text that is not a date.
 */
export const endOf = (until: string | undefined): number | undefined => {
  if (until === undefined || until.trim() === "") return undefined;
  const at = Date.parse(until);
  return Number.isFinite(at) ? at : undefined;
};

/**
 * What is left from one moment to the end.
 *
 * @param end - The moment the countdown ends, in ms.
 * @param now - The moment it is, in ms.
 * @returns Whole days, hours, minutes and seconds left (seconds rounded up, so the last second
 * reads 1 until it is over), all 0 once the end has come.
 */
export const leftUntil = (end: number, now: number): Left => {
  const total = Math.max(0, Math.ceil((end - now) / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    ended: total === 0,
  };
};

/**
 * How long until the next whole second of the countdown, so a tick lands as the digit changes.
 *
 * @param end - The moment the countdown ends, in ms.
 * @param now - The moment it is, in ms.
 * @returns From 1 to 1000 ms.
 */
export const nextTick = (end: number, now: number): number => {
  const rest = (end - now) % 1000;
  return rest <= 0 ? 1000 : Math.max(1, Math.ceil(rest));
};
