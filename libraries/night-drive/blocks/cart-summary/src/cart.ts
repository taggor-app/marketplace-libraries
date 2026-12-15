/**
 * The arithmetic of the cart summary, pure: quantities, the promo code a visitor typed,
 * the totals in whole cents and the way to free shipping. No DOM, so the tests read numbers.
 */
import { clamp } from "../../../shared/numbers";

/** A line of the cart, as the `items` prop gives it. */
export interface Item {
  readonly id: string;
  readonly name: string;
  /** The price of one unit. */
  readonly price: number;
  readonly quantity: number;
  /** A short line under the name: a size, a color. */
  readonly note?: string | undefined;
}

/** The promo code in force, as the page gives it in `discount`. */
export interface Code {
  readonly code: string;
  /** The discount, in percent of the subtotal. */
  readonly percent?: number | undefined;
  /** The discount as a fixed amount, used when there is no percent; never more than the subtotal. */
  readonly amount?: number | undefined;
}

/** What the page adds to the goods: the shipping cost and the tax. */
export interface Extras {
  readonly shipping?: number | undefined;
  readonly tax?: number | undefined;
}

/** The most units a line holds. */
export const MAX_QUANTITY = 99;

/**
 * A quantity kept in range.
 *
 * @param quantity - The quantity asked for (a broken number counts as 0).
 * @returns A whole quantity from 0 to `MAX_QUANTITY`.
 */
export const clampQuantity = (quantity: number): number =>
  Number.isFinite(quantity) ? clamp(Math.round(quantity), 0, MAX_QUANTITY) : 0;

/** The money of a cart; every amount is rounded to cents. */
export interface Totals {
  /** How many units the cart holds. */
  readonly units: number;
  readonly subtotal: number;
  readonly discount: number;
  /** The shipping cost charged: 0 once the free-shipping threshold is reached. */
  readonly shipping: number;
  readonly tax: number;
  /** What the visitor pays: the goods after the discount, plus shipping and tax. */
  readonly total: number;
  /** What is missing to reach free shipping, 0 when reached or when the cart has no threshold. */
  readonly left: number;
  /** The share of the way to free shipping, from 0 to 1 (1 without a threshold). */
  readonly share: number;
  /** Whether a cart with something in it reached the threshold. */
  readonly free: boolean;
}

/** An amount in whole cents. */
const toCents = (amount: number): number => Math.round(amount * 100);

/** An amount the page gave, where a missing or senseless one counts as nothing. */
const atLeastZero = (amount: number | undefined): number =>
  amount !== undefined && Number.isFinite(amount) ? Math.max(0, amount) : 0;

/** The discount of a code on a subtotal, in cents: its percent, else its fixed amount. */
const discountOf = (subtotal: number, code: Code | undefined): number => {
  if (code === undefined) return 0;
  if (code.percent !== undefined) return Math.round((subtotal * atLeastZero(code.percent)) / 100);
  return toCents(atLeastZero(code.amount));
};

/**
 * The totals of a cart. The sums are done in whole cents, so a discount of half a cent rounds up
 * instead of falling to a binary fraction.
 *
 * @param items - The lines, with their current quantities.
 * @param code - The applied promo code, when there is one.
 * @param freeShippingAt - The total from which shipping is free; 0 or less means no threshold.
 * @param extras - The shipping cost and the tax the page adds.
 * @returns The units, the subtotal, the discount of the code, shipping, tax, the total and the way
 * to free shipping, which is measured on the goods after the discount.
 */
export const totalsOf = (
  items: readonly Item[],
  code: Code | undefined,
  freeShippingAt: number,
  extras: Extras = {},
): Totals => {
  const units = items.reduce((sum, item) => sum + clampQuantity(item.quantity), 0);
  const subtotal = items.reduce(
    (sum, item) => sum + toCents(Math.max(0, item.price)) * clampQuantity(item.quantity),
    0,
  );
  const discount = Math.min(subtotal, discountOf(subtotal, code));
  const goods = subtotal - discount;
  const threshold = freeShippingAt > 0 ? toCents(freeShippingAt) : 0;
  const free = units > 0 && goods >= threshold;
  const shipping =
    units === 0 || (threshold > 0 && free) ? 0 : toCents(atLeastZero(extras.shipping));
  const tax = units === 0 ? 0 : toCents(atLeastZero(extras.tax));
  return {
    units,
    subtotal: subtotal / 100,
    discount: discount / 100,
    shipping: shipping / 100,
    tax: tax / 100,
    total: (goods + shipping + tax) / 100,
    left: threshold === 0 ? 0 : Math.max(0, threshold - goods) / 100,
    share: threshold === 0 ? 1 : Math.min(1, goods / threshold),
    free,
  };
};
