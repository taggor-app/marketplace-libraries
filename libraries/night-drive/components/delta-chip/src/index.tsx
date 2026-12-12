/**
 * Delta chip (`nd-delta-chip`): how much a number changed, as a small colored pill with a
 * triangle that points up or down.
 *
 * - green for a change that is good and red for one that is bad; `invert` swaps them, for a
 *   number where down is good (a cost, a response time);
 * - the triangle flips with a spring when the sign changes;
 * - a screen reader gets words (`up 12%`), not a triangle.
 */
import { defineTaggorComponent, formatNumber, prop } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { textsProp, useTexts } from "../../../shared/wording";
import { formatPercent, withUnit } from "../../../shared/format";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-delta-chip",
  tag: "nd-delta-chip",
  title: "Delta chip",
  description:
    "How much a number changed: a small pill, green or red, with a triangle that points up or down.",
  props: {
    delta: prop.number({
      min: -1e9,
      max: 1e9,
      default: 0,
      description: "The change; negative is a drop.",
    }),
    unit: prop.string({
      maxLength: 16,
      default: "%",
      description:
        "Unit written with the number: % by default (written as the language writes it), or pts, km; empty for none.",
    }),
    invert: prop.boolean({ description: "A drop is the good direction (a cost, a wait)." }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: { chip: { description: "The chip." } },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    css`
      .chip {
        --tone: var(--g-good);
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 0;
        padding-inline: 7px 9px;
        font-size: 12.5px;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        line-height: 1.45;
        white-space: nowrap;
        border-radius: 999px;
        color: var(--tone);
        background-color: color-mix(in oklab, var(--tone) 14%, transparent);
        transition:
          color 0.3s linear,
          background-color 0.3s linear;
      }
      .chip.bad {
        --tone: var(--g-bad);
      }
      .chip.flat {
        --tone: var(--g-ink2);
        padding-inline-start: 9px;
      }
      svg {
        width: 10px;
        height: 10px;
        transition: transform 0.5s var(--g-spring);
      }
      .chip.down svg {
        transform: rotate(180deg);
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const amount = Math.abs(props.delta);
    // A percentage is written the way the language writes it; another unit goes after the number.
    const size =
      props.unit === "%"
        ? formatPercent(locale, amount, 1)
        : withUnit(formatNumber(locale, amount, { maximumFractionDigits: 1 }), props.unit);
    const down = props.delta < 0;
    const flat = props.delta === 0;
    return (
      <span
        class={rootClass(
          props.theme,
          true,
          cx("chip", down && "down", flat ? "flat" : down !== props.invert && "bad"),
        )}
        part={context.part("chip")}
      >
        {flat ? null : (
          <svg viewBox="0 0 10 10" aria-hidden="true">
            <path d="M5 1.5 9 8H1Z" fill="currentColor" />
          </svg>
        )}
        <span class="nd-sr">{flat ? t("same") : t(down ? "down" : "up", { n: size })}</span>
        <span aria-hidden="true">{size}</span>
      </span>
    );
  },
});
