/**
 * The arithmetic of the heatmap calendar, pure: which days are shown, how strong each
 * one is, the date of a day and where an arrow key moves the focus. The grid is weeks across and
 * the seven days of a week down; a day's index counts down a week, then on to the next one. No DOM,
 * so the tests read numbers.
 */

/** The days of a week: the rows of the grid. */
export const DAYS = 7;

/** The strongest intensity level; level 0 is an empty day. */
export const LEVELS = 4;

/**
 * The days the grid shows.
 *
 * @param values - One number per day, oldest first.
 * @param weeks - How many weeks the grid may hold.
 * @returns `first` (the index in `values` of the first day shown: the series is cut from the
 * start to its last `weeks` weeks), the `days` shown and how many `columns` they take.
 */
export const visibleDays = (
  values: readonly number[],
  weeks: number,
): { first: number; days: readonly number[]; columns: number } => {
  const most = Math.max(1, Math.floor(weeks)) * DAYS;
  const first = Math.max(0, values.length - most);
  const days = values.slice(first);
  return { first, days, columns: Math.max(1, Math.ceil(days.length / DAYS)) };
};

/**
 * How strong a day is.
 *
 * @param value - The day's number.
 * @param max - The highest number of the days shown.
 * @returns 0 for nothing (or a non-finite value), else 1 to `LEVELS` in equal steps up to `max`.
 */
export const level = (value: number, max: number): number => {
  if (!Number.isFinite(value) || value <= 0 || max <= 0) return 0;
  return Math.min(LEVELS, Math.max(1, Math.ceil((value / max) * LEVELS)));
};

/**
 * The day an arrow key moves the focus to.
 *
 * @param at - The index of the focused day.
 * @param key - The `key` of the keyboard event.
 * @param count - How many days are shown.
 * @returns The new index (up and down a day, left and right a week, Home and End to the first and
 * last week of the same weekday, never out of the grid), or `undefined` when the key is not the
 * grid's.
 */
export const moveDay = (at: number, key: string, count: number): number | undefined => {
  const row = at % DAYS;
  const lastOfRow = count - 1 - ((count - 1 - row + DAYS) % DAYS);
  const moves: Record<string, number> = {
    ArrowUp: row === 0 ? at : at - 1,
    ArrowDown: row === DAYS - 1 ? at : at + 1,
    ArrowLeft: at - DAYS,
    ArrowRight: at + DAYS,
    Home: row,
    End: lastOfRow,
  };
  const next = moves[key];
  if (next === undefined) return undefined;
  return next < 0 || next >= count ? at : next;
};

/**
 * The calendar date of a day.
 *
 * @param start - The date of the first value, as `YYYY-MM-DD`.
 * @param index - How many days after it.
 * @returns The date as `YYYY-MM-DD` (UTC arithmetic, so no daylight-saving slip), or `undefined`
 * when `start` is absent or not a date.
 */
export const dateOf = (start: string | undefined, index: number): string | undefined => {
  if (start === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return undefined;
  const time = Date.parse(`${start}T00:00:00Z`);
  if (Number.isNaN(time)) return undefined;
  return new Date(time + index * 86400000).toISOString().slice(0, 10);
};
