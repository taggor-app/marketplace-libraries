/**
 * Badge (`cb-badge`): a small label or count that is not pressed.
 *
 * - a chunky pill with a thick outline on a short edge, in five tones: neutral, accent, good
 *   (lime), warn (gold) and bad (red);
 * - a count shows instead of the label; past `max` it shows `99+`; when the count changes, the new
 *   number pops in;
 * - `dot` keeps only a round dot, and the label or the count is read by screen readers;
 * - not a control: it has no focus and no events.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { formatFixed } from "../../../shared/format";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { isOver, TONES } from "./count";

export default defineTaggorComponent({
  name: "cb-badge",
  tag: "cb-badge",
  title: "Badge",
  description:
    "A small label or count on a chunky outlined pill, in five tones, or only a dot; a new count pops in, and past its most it shows 99+.",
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
  cssVars: { ...CB_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    css`
      .badge {
        --bg: var(--g-cap);
        --fg: var(--g-ink);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 26px;
        height: 24px;
        margin-bottom: 2px;
        padding: 0 9px;
        font-family: var(--g-round);
        font-size: 12.5px;
        font-weight: 900;
        line-height: 1;
        white-space: nowrap;
        color: var(--fg);
        background-color: var(--bg);
        border: 2px solid var(--g-edge);
        border-radius: var(--g-pill);
        box-shadow: 0 2px 0 var(--g-edge);
      }
      .accent {
        --bg: var(--g-a);
        --fg: var(--g-on-a);
      }
      .good {
        --bg: var(--g-lime);
        --fg: var(--g-on-play);
      }
      .warn {
        --bg: var(--g-gold);
        --fg: var(--g-on-play);
      }
      .bad {
        --bg: #ff4d6d;
        --fg: #1d1641;
      }
      .dot {
        width: 14px;
        min-width: 0;
        height: 14px;
        padding: 0;
      }
      .neutral.dot {
        --bg: var(--g-ink3);
      }
      .text {
        display: block;
        animation: pop 0.45s var(--g-pop);
      }
      @keyframes pop {
        from {
          transform: translateY(6px) scale(0.5);
          opacity: 0;
        }
      }
      @media (forced-colors: active) {
        .badge {
          forced-color-adjust: none;
          color: CanvasText;
          background-color: Canvas;
          border-color: CanvasText;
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
            <span class="text cb-num" key={text}>
              {text}
            </span>
          )}
        </span>
      </span>
    );
  },
});
