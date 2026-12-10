/**
 * Success panel (`nd-success-panel`): what a form shows once it is done. A round mark that lands
 * with a spring while its check draws itself, a heading and a line of text.
 *
 * - the mark plays on first sight; `waiting` holds it back, for a parent that keeps the panel
 *   folded until its form is sent;
 * - focusing the element focuses its heading, so the parent can move the focus there when the
 *   button the visitor pressed goes away, and a screen reader reads the confirmation.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { useSeen } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

export default defineTaggorComponent({
  name: "nd-success-panel",
  tag: "nd-success-panel",
  title: "Success panel",
  description:
    "What a form shows once it is done: a round mark that lands with a spring while its check draws itself, a heading and a line of text.",
  props: {
    heading: prop.string({ maxLength: 80, description: "The heading." }),
    text: prop.string({
      maxLength: 200,
      description: "The line under the heading.",
    }),
    waiting: prop.boolean({
      description: "Holds the mark back, undrawn, until the panel is revealed.",
    }),
    level: levelProp(3),
    theme: THEME_PROP,
  },
  parts: {
    mark: { description: "The round mark with the check." },
    heading: { description: "The heading." },
    text: { description: "The line under the heading." },
  },
  cssVars: { ...ND_CSS_VARS },
  delegatesFocus: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        display: grid;
        justify-items: center;
        gap: 6px;
        padding: 14px 8px;
        text-align: center;
      }
      .mark {
        width: 56px;
        height: 56px;
        margin-bottom: 6px;
        fill: none;
        stroke: var(--g-on-a);
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
        filter: drop-shadow(0 10px 14px var(--g-a-glow));
        transition: transform 0.7s 0.15s var(--g-spring);
      }
      .mark circle {
        fill: var(--g-a);
        stroke: none;
      }
      .mark path {
        stroke-dasharray: 20;
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.5s 0.45s var(--g-out);
      }
      .held .mark {
        transform: scale(0.4);
      }
      .held .mark path {
        stroke-dashoffset: 20;
      }
      .h {
        margin: 0;
        font-size: 16px;
        font-weight: 650;
        letter-spacing: -0.01em;
        line-height: 1.3;
      }
      .h:focus {
        outline: none;
      }
      p {
        margin: 0;
        font-size: 14px;
        color: var(--g-ink2);
      }
    `,
  ],
  render: (props, context) => {
    const { part } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const text = givenText(props.text);
    return (
      <div
        class={rootClass(props.theme, true, "root", (!seen || props.waiting) && "held")}
        ref={root}
      >
        <svg class="mark" part={part("mark")} viewBox="0 0 56 56" aria-hidden="true">
          <circle cx="28" cy="28" r="28" />
          <path d="M17.5 28.8l7.2 7.2 13.8-15" pathLength={20} />
        </svg>
        <Heading level={props.level} class="h" part={part("heading")} tabIndex={-1}>
          {givenText(props.heading)}
        </Heading>
        {text === undefined ? null : <p part={part("text")}>{text}</p>}
      </div>
    );
  },
});
