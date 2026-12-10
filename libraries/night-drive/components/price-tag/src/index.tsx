/**
 * Price tag (`nd-price-tag`): a price set like a price. The currency symbol sits small beside
 * the digits, the digits roll when the amount changes, and a short text after them says what the
 * price is for (`/mo`).
 *
 * - formats the amount in the page's language and the currency given;
 * - the symbol goes where the language puts it, before or after the digits;
 * - a screen reader gets the whole price as one text.
 */
import { defineTaggorComponent, prop, useLocale } from "@taggor/component";

import { css } from "../../../shared/css";
import { splitAmount } from "../../../shared/numbers";
import { CURRENCY_PROP, formatPrice } from "../../../shared/price";
import { Roll, rollStyles } from "../../../shared/roll";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { sizeProp } from "../../../shared/sizes";

export default defineTaggorComponent({
  name: "nd-price-tag",
  tag: "nd-price-tag",
  title: "Price tag",
  description:
    "A price with a small currency symbol, digits that roll when the amount changes and a short text after them.",
  props: {
    amount: prop.number({ min: 0, max: 1e9, default: 0, description: "The price." }),
    currency: CURRENCY_PROP,
    decimals: prop.number({
      min: 0,
      max: 4,
      integer: true,
      description: "Decimal places; by default none for a whole price and 2 otherwise.",
    }),
    per: prop.string({
      maxLength: 24,
      description: "A short text after the price, like /mo or each.",
    }),
    size: sizeProp([14, 18, 30, 38, 46], "type"),
    label: prop.string({
      maxLength: 160,
      description: "What a screen reader reads; by default the price and the text after it.",
    }),
    theme: THEME_PROP,
  },
  parts: { price: { description: "The price." } },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    rollStyles,
    css`
      :host {
        vertical-align: baseline;
      }
      .price {
        display: inline-flex;
        align-items: baseline;
        gap: 2px;
        font-size: 30px;
        line-height: 1;
        white-space: nowrap;
      }
      .price.xs {
        font-size: 14px;
      }
      .price.sm {
        font-size: 18px;
      }
      .price.lg {
        font-size: 38px;
      }
      .price.xl {
        font-size: 46px;
      }
      .nd-unit.before {
        align-self: flex-start;
        margin-top: 0.22em;
      }
      .per {
        margin-inline-start: 3px;
        font-size: 0.3em;
        font-weight: 550;
        letter-spacing: 0;
        color: var(--g-ink2);
      }
      .price.xs .nd-unit,
      .price.sm .nd-unit {
        font-size: 0.7em;
        margin-top: 0;
        align-self: baseline;
      }
      .price.xs .per,
      .price.sm .per {
        font-size: 0.68em;
      }
    `,
  ],
  render: (props, context) => {
    const { locale } = useLocale(context);
    const text = formatPrice(locale, props.amount, props.currency, props.decimals);
    const pieces = splitAmount(text);
    const per = givenText(props.per);
    const spoken = givenText(props.label) ?? (per === undefined ? text : `${text} ${per}`);
    return (
      <span
        class={rootClass(props.theme, true, "price", "nd-num", props.size !== "md" && props.size)}
        part={context.part("price")}
      >
        <span class="nd-sr">{spoken}</span>
        {pieces.before === "" ? null : (
          <span class="nd-unit before" aria-hidden="true">
            {pieces.before}
          </span>
        )}
        <Roll text={pieces.digits} />
        {pieces.after === "" ? null : (
          <span class="nd-unit" aria-hidden="true">
            {pieces.after}
          </span>
        )}
        {per === undefined ? null : (
          <span class="per" aria-hidden="true">
            {per}
          </span>
        )}
      </span>
    );
  },
});
