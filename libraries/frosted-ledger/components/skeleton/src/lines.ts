/**
 * The arithmetic of the skeleton, pure: how wide each placeholder line of a paragraph is. No DOM,
 * so the tests read values.
 */

/** The most lines a skeleton draws. */
export const MAX_LINES = 8;

/** How wide the last line of a paragraph is, in percent: a paragraph rarely ends at the edge. */
const LAST_LINE = 62;

/**
 * The width of each placeholder line.
 *
 * @param count - How many lines; kept from 1 to `MAX_LINES` (a broken number counts as 1).
 * @returns One width per line, in percent: full lines and a shorter last one; a single line is
 * full.
 */
export const lineWidths = (count: number): number[] => {
  const lines = Number.isFinite(count) ? Math.min(MAX_LINES, Math.max(1, Math.round(count))) : 1;
  return Array.from({ length: lines }, (_, at) =>
    lines > 1 && at === lines - 1 ? LAST_LINE : 100,
  );
};
