/**
 * Number formatting shared by the components, on top of the SDK's `formatNumber`: the same number
 * reads the same everywhere.
 */
import { formatNumber, prop } from "@taggor/component";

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

/** The `unit` prop, the same declaration in every component that shows a number with a unit. */
export const UNIT_PROP = prop.string({
  maxLength: 16,
  description:
    "Unit shown with the number, like %, °, km or min. A word takes a space before it; a sign does not.",
});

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
