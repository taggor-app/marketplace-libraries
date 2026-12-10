/**
 * Rolling number (`nd-rolling-number`): a number shown as an odometer. Each digit is a column
 * that rolls to its place with a spring when the amount changes, so a price or a count rolls
 * instead of blinking.
 *
 * - formats the amount in the page's language: plain, currency, percent or compact (`1.2K`);
 * - `text` rolls a text written by the page instead (`R$ 49,90`);
 * - takes the font, size and color of where it sits, so it works inside a sentence or a heading;
 * - a screen reader gets the whole value as one text, never digit by digit.
 */
import { defineTaggorComponent, prop, useLocale } from "@taggor/component";

import { css } from "../../../shared/css";
import { Roll, rollStyles } from "../../../shared/roll";
import { CURRENCY_PROP } from "../../../shared/price";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { formatAmount, FORMATS } from "./amount";

export default defineTaggorComponent({
  name: "nd-rolling-number",
  tag: "nd-rolling-number",
  title: "Rolling number",
  description:
    "A number shown as an odometer: each digit rolls to its place with a spring when the amount changes.",
  props: {
    amount: prop.number({
      min: -1e12,
      max: 1e12,
      default: 0,
      description: "The number to show.",
    }),
    format: prop.enum({
      values: [...FORMATS],
      default: "number",
      description: "How the amount is written: plain, currency, percent (12 is 12%) or compact.",
    }),
    currency: CURRENCY_PROP,
    decimals: prop.number({
      min: 0,
      max: 6,
      integer: true,
      description: "Decimal places; by default the ones the amount is written with, at most 2.",
    }),
    text: prop.string({
      maxLength: 40,
      description: "A text to roll instead of the formatted amount, like R$ 49,90.",
    }),
    label: prop.string({
      maxLength: 120,
      description: "What a screen reader reads; by default the value shown.",
    }),
    theme: THEME_PROP,
  },
  parts: { number: { description: "The number." } },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    rollStyles,
    css`
      :host {
        vertical-align: baseline;
      }
      .root {
        display: inline-flex;
        align-items: baseline;
        font: inherit;
        font-variant-numeric: tabular-nums;
        color: inherit;
        white-space: nowrap;
      }
    `,
  ],
  render: (props, context) => {
    const { locale } = useLocale(context);
    const shown = props.text ?? formatAmount(locale, props.amount, props);
    return (
      <span class={rootClass(props.theme, true, "root")} part={context.part("number")}>
        <span class="nd-sr">{props.label ?? shown}</span>
        <Roll text={shown} />
      </span>
    );
  },
});
