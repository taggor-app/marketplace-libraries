/**
 * Badge (`fl-badge`): a small label or count that is not pressed.
 *
 * - a small pill of frosted glass with a hairline edge and a lit top: neutral in the ink, accent
 *   in solid cobalt, good, warn and bad as a tint of their color with an edge in it;
 * - `count` shows a number in the page's language instead of the label, and past `max` it shows
 *   `max` with a plus (`99+`);
 * - `dot` keeps only a small dot of the tone, and the label or count goes to screen readers.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { formatFixed } from "../../../shared/format";
import { givenText } from "../../../shared/text";
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { isOver } from "./count";

const TONES = ["neutral", "accent", "good", "warn", "bad"] as const;

export default defineTaggorComponent({
  name: "fl-badge",
  tag: "fl-badge",
  title: "Badge",
  description:
    "A small label or count on a pill of frosted glass, in five tones, or only a dot; past its most it shows 99+.",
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
      description: "The color: neutral, accent, good, warn or bad.",
    }),
    dot: prop.boolean({
      description: "Shows only a dot; the label or the count is read by screen readers.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: { badge: { description: "The badge." } },
  cssVars: { ...FL_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    css`
      .badge {
        --tone: var(--g-ink);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 22px;
        height: 22px;
        padding: 0 8px;
        font-size: 12px;
        font-weight: 650;
        line-height: 1;
        letter-spacing: 0.01em;
        white-space: nowrap;
        color: var(--tone);
        border-radius: var(--g-pill);
        background-color: var(--g-pane-hi);
        -webkit-backdrop-filter: var(--g-frost);
        backdrop-filter: var(--g-frost);
        box-shadow:
          var(--g-glare),
          inset 0 0 0 1px var(--g-hair),
          0 1px 3px -1px light-dark(rgb(20 40 90 / 0.2), rgb(0 0 0 / 0.5));
        outline: 1px solid transparent;
        outline-offset: -1px;
        vertical-align: middle;
      }
      .badge.good {
        --tone: var(--g-good);
      }
      .badge.warn {
        --tone: var(--g-warn);
      }
      .badge.bad {
        --tone: var(--g-bad);
      }
      .badge.good,
      .badge.warn,
      .badge.bad {
        background-color: color-mix(in oklab, var(--tone) 12%, var(--g-pane-hi));
        box-shadow:
          var(--g-glare),
          inset 0 0 0 1px color-mix(in oklab, var(--tone) 55%, transparent);
      }
      .badge.accent {
        color: var(--g-on-a);
        background-color: var(--g-a);
        box-shadow:
          inset 0 1px 0 rgb(255 255 255 / 0.3),
          inset 0 -1px 0 rgb(0 0 0 / 0.15),
          0 2px 6px -2px var(--g-a-glow);
      }
      .text {
        display: inline-block;
      }
      .badge.dot {
        min-width: 0;
        width: 10px;
        height: 10px;
        padding: 0;
        background-color: var(--tone);
        box-shadow:
          inset 0 1px 0 rgb(255 255 255 / 0.4),
          0 0 0 2px var(--g-pane-hi);
      }
      .badge.dot.neutral {
        --tone: var(--g-ink2);
      }
      .badge.dot.accent {
        background-color: var(--g-a);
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
            <span class="text fl-num" key={text}>
              {text}
            </span>
          )}
        </span>
      </span>
    );
  },
});
