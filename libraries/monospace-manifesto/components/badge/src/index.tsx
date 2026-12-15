/**
 * Badge (`mm-badge`): a small label or count that is not pressed.
 *
 * - a tag of text in the heaviest cut; a count shows instead of the label, and above `max` the
 *   badge shows that number and a plus (`99+`, through `texts`);
 * - the tone is a shape and a glyph, never a color, so it reads in one ink: `neutral` is ruled,
 *   `accent` is an inverted block, `good` starts with `+`, `warn` with `!` and `bad` with `×`
 *   (glyphs drawn by CSS and hidden from screen readers);
 * - `dot` shows only a small square of ink; the label or the count is then its accessible name;
 * - a new value types itself in, a character at a time, and rests under reduced motion.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { formatFixed } from "../../../shared/format";
import { givenText } from "../../../shared/text";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import { isOver, TONES } from "./count";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "mm-badge",
  tag: "mm-badge",
  title: "Badge",
  description:
    "A small label or count that is not pressed: a ruled tag or an inverted block, its tone said with a glyph (+, !, ×) instead of a color, or only a square dot.",
  props: {
    label: prop.string({ maxLength: 30, description: "The badge's text." }),
    count: prop.number({
      integer: true,
      min: 0,
      max: 1e9,
      description: "A number shown instead of the label.",
    }),
    max: prop.number({
      integer: true,
      min: 1,
      max: 1e9,
      default: 99,
      description: "The most the count shows; above it the badge shows this number and a plus.",
    }),
    tone: prop.enum({
      values: [...TONES],
      default: "neutral",
      description:
        "The tone, said with a shape and a glyph: neutral, accent, good (+), warn (!) or bad (×).",
    }),
    dot: prop.boolean({
      description: "Shows only a dot; the label or the count is read by screen readers.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: { badge: { description: "The badge." } },
  cssVars: { ...MM_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    css`
      .badge {
        display: inline-flex;
        align-items: center;
        gap: 0.6ch;
        min-width: 22px;
        height: 22px;
        padding: 0 0.8ch;
        font-size: 12px;
        font-weight: 800;
        line-height: 1;
        white-space: nowrap;
        color: var(--g-ink);
        border: var(--g-bw) solid var(--g-ink);
        border-radius: var(--g-r);
      }
      .badge.accent {
        color: var(--g-on-a);
        background-color: var(--g-ink);
      }
      /* good, warn and bad: a dashed rule and a glyph before the text. */
      .badge.good,
      .badge.warn,
      .badge.bad {
        border-style: dashed;
      }
      .badge.good::before {
        content: "+" / "";
      }
      .badge.warn::before {
        content: "!" / "";
      }
      .badge.bad::before {
        content: "×" / "";
      }
      .badge.dot {
        min-width: 0;
        width: 10px;
        height: 10px;
        padding: 0;
        gap: 0;
        background-color: var(--g-ink);
        border-radius: min(var(--g-r), 2px);
      }
      .badge.dot.neutral {
        background-color: transparent;
      }
      .badge.dot::before {
        content: none;
      }
      /* A new value types itself in. */
      .text {
        animation: type var(--g-type);
      }
      @keyframes type {
        from {
          clip-path: inset(0 100% 0 0);
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const root = useRef<HTMLSpanElement>(null);
    const label = givenText(props.label);
    const text =
      props.count === undefined
        ? label
        : isOver(props.count, props.max)
          ? t("over", { max: formatFixed(locale, props.max) })
          : formatFixed(locale, props.count);

    return (
      <span class={rootClass(props.theme)} ref={root}>
        <span
          class={cx("badge", props.tone, props.dot && "dot")}
          part={context.part("badge")}
          role={props.dot && text !== undefined ? "img" : undefined}
          aria-label={props.dot ? text : undefined}
        >
          {props.dot || text === undefined ? null : (
            <span class="text" key={text}>
              {text}
            </span>
          )}
        </span>
      </span>
    );
  },
});
