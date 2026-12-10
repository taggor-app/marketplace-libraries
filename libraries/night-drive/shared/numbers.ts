/**
 * Number helpers shared by the components: bounds, steps and the pieces of a formatted amount.
 * Pure functions, no DOM.
 */

/**
 * A value held inside a range.
 *
 * @param value - The value.
 * @param min - The lowest result.
 * @param max - The highest result; a `max` under `min` gives `min`.
 * @returns `value`, or the bound it passed.
 */
export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(Math.max(min, max), value));

/**
 * A value rounded to a number of decimal places, never negative zero.
 *
 * @param value - The value.
 * @param digits - Decimal places, 0 to 10.
 * @returns The rounded value.
 */
export const roundTo = (value: number, digits = 0): number => {
  const scale = 10 ** clamp(Math.trunc(digits), 0, 10);
  const rounded = Math.round(value * scale) / scale;
  return rounded === 0 ? 0 : rounded;
};

/**
 * How many decimal places a number is written with.
 *
 * @param value - The number (a step, a price).
 * @returns The count of decimals, 0 for a whole number, at most 10.
 */
export const decimalsOf = (value: number): number => {
  if (!Number.isFinite(value) || Number.isInteger(value)) return 0;
  const text = value.toFixed(10).replace(/0+$/, "");
  return text.length - text.indexOf(".") - 1;
};

/**
 * How many decimals the values of a stepped range are written with.
 *
 * @param step - The distance between two stops.
 * @param min - Where the stops begin.
 * @returns The most decimals either is written with.
 */
export const stepDecimals = (step: number, min: number): number =>
  Math.max(decimalsOf(step), decimalsOf(min));

/**
 * An index held inside a list.
 *
 * @param index - The index asked for; rounded, and 0 when it is not a number.
 * @param count - How many items the list has.
 * @returns A whole index from 0 to the last item (0 for an empty list).
 */
export const clampIndex = (index: number, count: number): number =>
  Number.isFinite(index) ? clamp(Math.round(index), 0, Math.max(0, count - 1)) : 0;

/**
 * A value moved to the nearest step of a range, and held inside it.
 *
 * @param value - The value.
 * @param min - The start of the range, where the steps begin.
 * @param max - The end of the range.
 * @param step - The distance between two stops; 0 or less means any value.
 * @returns The nearest stop inside the range, free of floating-point dust.
 */
export const snap = (value: number, min: number, max: number, step: number): number => {
  const held = clamp(value, min, max);
  if (!(step > 0)) return held;
  const stepped = min + Math.round((held - min) / step) * step;
  return clamp(roundTo(stepped, stepDecimals(step, min)), min, max);
};

/**
 * Where a value sits in a range, as a share.
 *
 * @param value - The value.
 * @param min - The start of the range.
 * @param max - The end of the range.
 * @returns 0 at `min`, 1 at `max`, held between both; 0 for an empty range.
 */
export const shareOf = (value: number, min: number, max: number): number =>
  max > min ? clamp((value - min) / (max - min), 0, 1) : 0;

/** A formatted amount in pieces, so only its digits roll. */
export interface AmountPieces {
  /** What comes before the digits (a currency symbol, a sign), trimmed. */
  readonly before: string;
  /** The digits with their separators (`1,290.50`). */
  readonly digits: string;
  /** What comes after the digits (a currency code, a percent sign), trimmed. */
  readonly after: string;
}

/**
 * Splits a formatted amount around its digits.
 *
 * @param text - A formatted number (`$1,290.50`, `49,90 €`, `-12%`).
 * @returns The text before the digits, the digits and the text after; a text with no digit is
 * all `digits`.
 */
export const splitAmount = (text: string): AmountPieces => {
  const match = /\d(?:[\d.,\s  '’]*\d)?/.exec(text);
  if (match === null) return { before: "", digits: text, after: "" };
  return {
    before: text.slice(0, match.index).trim(),
    digits: match[0],
    after: text.slice(match.index + match[0].length).trim(),
  };
};
