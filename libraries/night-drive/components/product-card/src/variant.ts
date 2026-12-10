/**
 * The pure parts of the product card: the variant shapes, the color a swatch may paint with, the
 * price of a choice and how big the picture draws it. No DOM, so the tests read values.
 */

/** A color of the product, as the `colors` prop gives it. */
export interface Color {
  readonly id: string;
  readonly label: string;
  /** A hex color, like `#d9623b`. */
  readonly color: string;
  /** The address of a picture of the product in this color. */
  readonly image?: string;
  /** What the color adds to the base price. */
  readonly extra?: number;
}

/** A size of the product, as the `sizes` prop gives it. */
export interface Size {
  readonly id: string;
  readonly label: string;
  /** What the size adds to the base price. */
  readonly extra?: number;
}

/** How long the button says the product was added, in ms. */
export const ADDED_MS = 1600;

/**
 * The color a swatch may paint with.
 *
 * @param value - The `color` of a swatch, text that came from the page.
 * @returns The value when it is a 3 or 6 digit hex color (the only form that goes into a style),
 * otherwise `undefined`, and the picture keeps the accent.
 */
export const safeColor = (value: string | undefined): string | undefined =>
  value !== undefined && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : undefined;

/**
 * The price of a choice.
 *
 * @param base - The product's base price.
 * @param size - The chosen size, when the product has sizes.
 * @param color - The chosen color, when the product has colors.
 * @returns The base price plus what the size and the color add (never below 0), rounded to cents.
 */
export const priceOf = (
  base: number,
  size: Size | undefined,
  color: Color | undefined = undefined,
): number => Math.max(0, Math.round((base + (size?.extra ?? 0) + (color?.extra ?? 0)) * 100) / 100);

/**
 * How big the picture draws the product for a size, so a larger size looks larger.
 *
 * @param index - The position of the chosen size.
 * @param count - How many sizes the product has.
 * @returns A scale from 0.86 (the first size) to 1.08 (the last); 1 without sizes to compare.
 */
export const scaleOf = (index: number, count: number): number =>
  count > 1 ? Math.round((0.86 + (0.22 * index) / (count - 1)) * 100) / 100 : 1;
