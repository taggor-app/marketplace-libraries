/**
 * The pure part of the rolling number: turning an amount into the text that rolls. No DOM, so the
 * tests read values.
 */
import { formatCurrency, formatNumber } from "@taggor/component";

import { clamp, decimalsOf } from "../../../shared/numbers";

/** How an amount is written. */
export const FORMATS = ["number", "currency", "percent", "compact"] as const;

/** One of `FORMATS`. */
export type Format = (typeof FORMATS)[number];

/** What `formatAmount` needs besides the amount. */
export interface AmountStyle {
  readonly format: Format;
  /** ISO 4217 code, used by the `currency` format. */
  readonly currency: string;
  /** Decimal places; `undefined` keeps the ones the amount is written with (at most 2). */
  readonly decimals: number | undefined;
}

/**
 * An amount as text, in a language's conventions.
 *
 * @param locale - A BCP 47 language tag.
 * @param amount - The number; `percent` takes it as written (`12` is `12%`).
 * @param style - The format, the currency and the decimals.
 * @returns The formatted text.
 */
export const formatAmount = (locale: string, amount: number, style: AmountStyle): string => {
  const digits = clamp(style.decimals ?? Math.min(decimalsOf(amount), 2), 0, 6);
  const fraction = { minimumFractionDigits: digits, maximumFractionDigits: digits };
  if (style.format === "currency") return formatCurrency(locale, amount, style.currency, fraction);
  if (style.format === "percent")
    return formatNumber(locale, amount / 100, { style: "percent", ...fraction });
  if (style.format === "compact")
    return formatNumber(locale, amount, {
      notation: "compact",
      maximumFractionDigits: style.decimals ?? 1,
    });
  return formatNumber(locale, amount, fraction);
};
