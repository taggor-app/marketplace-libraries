/**
 * The pure parts of the date field: calendar days as ISO texts (`2026-03-09`), the weeks of a
 * month and where a key takes the focused day. Every sum is done in UTC, so a day never shifts
 * with the visitor's time zone. No DOM, so the tests read values.
 */

/** A calendar day as `YYYY-MM-DD`. */
export type Day = string;

const DAY_MS = 86_400_000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A text as a day.
 *
 * @param text - What a prop gave.
 * @returns The day, or `undefined` for a text that is not a real `YYYY-MM-DD` date.
 */
export const dayOf = (text: string | undefined): Day | undefined => {
  const match = ISO.exec(text?.trim() ?? "");
  if (match === null) return undefined;
  const [, year, month, date] = match;
  const time = Date.UTC(Number(year), Number(month) - 1, Number(date));
  const day = new Date(time).toISOString().slice(0, 10);
  return day === match[0] ? day : undefined;
};

/** The UTC time of a day. */
const timeOf = (day: Day): number => Date.parse(`${day}T00:00:00Z`);

/** The day of a UTC time. */
const fromTime = (time: number): Day => new Date(time).toISOString().slice(0, 10);

/**
 * A day some days away.
 *
 * @param day - The day to start from.
 * @param days - How many days to add (negative goes back).
 * @returns The day reached.
 */
export const addDays = (day: Day, days: number): Day => fromTime(timeOf(day) + days * DAY_MS);

/**
 * The same day some months away; a day the month does not have becomes its last one (31 January
 * plus a month is 28 or 29 February).
 *
 * @param day - The day to start from.
 * @param months - How many months to add (negative goes back).
 * @returns The day reached.
 */
export const addMonths = (day: Day, months: number): Day => {
  const from = new Date(timeOf(day));
  const first = Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, 1);
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return fromTime(first + (Math.min(from.getUTCDate(), last.getUTCDate()) - 1) * DAY_MS);
};

/**
 * A day kept between two bounds.
 *
 * @param day - The day.
 * @param min - The first day allowed, when there is one.
 * @param max - The last day allowed, when there is one.
 * @returns The day, or the bound it passed.
 */
export const clampDay = (day: Day, min: Day | undefined, max: Day | undefined): Day => {
  if (min !== undefined && day < min) return min;
  if (max !== undefined && day > max) return max;
  return day;
};

/**
 * The weeks a month shows.
 *
 * @param day - Any day of the month.
 * @param weekStart - The first day of the week: 0 for Sunday, 1 for Monday.
 * @returns Whole weeks from the one that holds the 1st to the one that holds the last day; each
 * holds seven days, some of them of the months around.
 */
export const weeksOf = (day: Day, weekStart: number): Day[][] => {
  const first = `${day.slice(0, 8)}01`;
  const lead = (new Date(timeOf(first)).getUTCDay() - weekStart + 7) % 7;
  const last = addDays(addMonths(first, 1), -1);
  const weeks: Day[][] = [];
  for (let start = addDays(first, -lead); start <= last; start = addDays(start, 7))
    weeks.push(Array.from({ length: 7 }, (_, at) => addDays(start, at)));
  return weeks;
};

/**
 * The day a key moves the focus to in the calendar.
 *
 * @param key - The `key` of a keyboard event; under right-to-left text the caller swaps the
 * horizontal arrows first.
 * @param day - The focused day.
 * @param weekStart - The first day of the week: 0 for Sunday, 1 for Monday.
 * @param shift - Whether Shift is held: Page Up and Page Down then move a year.
 * @returns The day to focus, or `undefined` for a key that does not move.
 */
export const movedDay = (
  key: string,
  day: Day,
  weekStart: number,
  shift = false,
): Day | undefined => {
  const weekday = (new Date(timeOf(day)).getUTCDay() - weekStart + 7) % 7;
  if (key === "ArrowLeft") return addDays(day, -1);
  if (key === "ArrowRight") return addDays(day, 1);
  if (key === "ArrowUp") return addDays(day, -7);
  if (key === "ArrowDown") return addDays(day, 7);
  if (key === "Home") return addDays(day, -weekday);
  if (key === "End") return addDays(day, 6 - weekday);
  if (key === "PageUp") return addMonths(day, shift ? -12 : -1);
  if (key === "PageDown") return addMonths(day, shift ? 12 : 1);
  return undefined;
};

/**
 * Today, where the visitor is.
 *
 * @param now - The current moment.
 * @returns The local calendar day.
 */
export const todayOf = (now: Date): Day =>
  fromTime(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
