/**
 * Number formatting shared by the components, on top of the SDK's `formatNumber`: the same number
 * reads the same everywhere.
 */
import { formatNumber, prop } from "@taggor/component";

/**
 * How many decimals a series is written with: none when every value is whole, else one.
 *
 * @param values - The series.
 * @returns 0 or 1.
 */
const seriesDecimals = (values: readonly number[]): number =>
  values.every((value) => Number.isInteger(value)) ? 0 : 1;

/**
 * A number with a fixed count of decimals.
 *
 * @param locale - A BCP 47 language tag.
 * @param value - The number.
 * @param decimals - Decimal places, always shown.
 * @returns The formatted number (`1,284.0`).
 */
export const formatFixed = (locale: string, value: number, decimals = 0): string =>
  formatNumber(locale, value, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/**
 * A number in short form, for an axis or a mark.
 *
 * @param locale - A BCP 47 language tag.
 * @param value - The number.
 * @returns The compact form, with one decimal at most (`12.4K`).
 */
export const formatCompact = (locale: string, value: number): string =>
  formatNumber(locale, value, { notation: "compact", maximumFractionDigits: 1 });

/** The `unit` prop, the same declaration in every component that shows a number with a unit. */
export const UNIT_PROP = prop.string({
  maxLength: 16,
  description:
    "Unit shown with the number, like %, °, km or min. A word takes a space before it; a sign does not.",
});

/** The `decimals` prop of a component that shows numbers. */
export const DECIMALS_PROP = prop.number({
  integer: true,
  min: 0,
  max: 4,
  description:
    "Decimal places of the numbers; by default none for whole numbers and one otherwise.",
});

/**
 * The decimal places a component shows.
 *
 * @param asked - The `decimals` prop.
 * @param values - The numbers shown together.
 * @returns What the page asked for, else what `seriesDecimals` picks for the numbers.
 */
export const decimalsFor = (asked: number | undefined, values: readonly number[]): number =>
  asked ?? seriesDecimals(values);

/**
 * A number with its unit, as one text.
 *
 * @param text - The number, already formatted.
 * @param unit - The unit; blank for none.
 * @returns The number alone, the number and a sign together (`12%`, `21°`, `3k`), or the number,
 * a no-break space and a word of two letters or more (`12 km`, `45 min`).
 */
export const withUnit = (text: string, unit: string | undefined): string => {
  const sign = unit?.trim() ?? "";
  if (sign === "") return text;
  return /^\p{L}{2,}/u.test(sign) ? `${text}\u00a0${sign}` : `${text}${sign}`;
};

/**
 * A percentage in a language's conventions (`12%`, `12 %`, `%12`).
 *
 * @param locale - A BCP 47 language tag.
 * @param value - The percentage as a number: 12 is 12%.
 * @param decimals - The most decimal places to show.
 * @returns The percentage as text.
 */
export const formatPercent = (locale: string, value: number, decimals = 0): string =>
  formatNumber(locale, value / 100, { style: "percent", maximumFractionDigits: decimals });
