/** Text helpers shared by the components. Pure functions, no DOM. */

/**
 * A text a child got from its parent, or nothing. A parent that stops passing an optional prop
 * leaves an empty text behind (a DOM property cannot be taken back, only emptied), so a blank
 * text means "not given".
 *
 * @param value - The prop.
 * @returns The text, or `undefined` when it is missing or blank.
 */
export const givenText = (value: string | undefined): string | undefined =>
  value === undefined || value.trim() === "" ? undefined : value;

/**
 * Whether a text has the shape of an e-mail address: something, an at sign, and a domain with a
 * dot and an ending of two characters or more. A quick check for a form; the server has the last
 * word.
 *
 * @param value - The text typed, already trimmed.
 * @returns Whether it looks like an address.
 */
export const looksLikeEmail = (value: string): boolean =>
  value.length <= 254 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(value);

/**
 * Whether a text looks like a web address: http or https, a host with a dot, no spaces.
 *
 * @param value - The text typed, already trimmed.
 * @returns Whether it looks like an address a browser can open.
 */
export const looksLikeUrl = (value: string): boolean =>
  /^https?:\/\/[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(value);

/**
 * Whether a text looks like a phone number: digits with the usual separators, at least six
 * digits.
 *
 * @param value - The text typed, already trimmed.
 * @returns Whether it looks like a phone number.
 */
export const looksLikePhone = (value: string): boolean =>
  /^\+?[\d\s().-]+$/.test(value) && value.replace(/\D/g, "").length >= 6;

/**
 * Whether a text is a number, with a dot or a comma for the decimals.
 *
 * @param value - The text typed, already trimmed.
 * @returns Whether it is a number.
 */
export const looksLikeNumber = (value: string): boolean => /^-?\d+([.,]\d+)?$/.test(value);
