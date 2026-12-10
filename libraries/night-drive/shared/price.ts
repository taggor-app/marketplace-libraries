/**
 * One way to write a price, so every component of the library shows the same text for the same
 * amount.
 */
import { formatCurrency, prop } from "@taggor/component";

import { clamp, decimalsOf } from "./numbers";

/** The `currency` prop, the same declaration in every component that shows money. */
export const CURRENCY_PROP = prop.string({
  minLength: 3,
  maxLength: 3,
  default: "USD",
  description: "ISO 4217 code of the amounts, like USD, EUR or BRL.",
});

/**
 * A price as text, in a language's conventions.
 *
 * @param locale - A BCP 47 language tag.
 * @param amount - The price.
 * @param currency - Its ISO 4217 code.
 * @param decimals - Decimal places; by default none for a whole price and 2 otherwise.
 * @returns The formatted price (`$29`, `$9.50`, `R$ 49,90`).
 */
export const formatPrice = (
  locale: string,
  amount: number,
  currency: string,
  decimals?: number,
): string => {
  const digits = clamp(decimals ?? (decimalsOf(amount) === 0 ? 0 : 2), 0, 4);
  return formatCurrency(locale, amount, currency, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
};

/**
 * The decimal places a currency is written with (2 for USD, 0 for JPY).
 *
 * @param currency - ISO 4217 code.
 * @returns The currency's own places; 2 for a code the browser does not know.
 */
export const currencyDecimals = (currency: string): number => {
  try {
    return (
      new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
};
