/**
 * Divider (`mm-divider`): a rule between content.
 *
 * - a dashed rule of ink, like a row of `-` set across the page, with an optional short text in
 *   the middle, between two slashes;
 * - `horizontal` runs across the content; `vertical` stands between the items of a row and takes
 *   the height of the row;
 * - a `role="separator"` with its orientation, named by the text when there is one.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { givenText } from "../../../shared/text";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

const ORIENTATIONS = ["horizontal", "vertical"] as const;

export default defineTaggorComponent({
  name: "mm-divider",
  tag: "mm-divider",
  title: "Divider",
  description:
    "A rule between content: a dashed line of ink, with an optional short text in the middle between slashes.",
  props: {
    label: prop.string({ maxLength: 60, description: "A short text in the middle of the rule." }),
    orientation: prop.enum({
      values: [...ORIENTATIONS],
      default: "horizontal",
      description: "Across the content (horizontal) or between items of a row (vertical).",
    }),
    theme: THEME_PROP,
  },
  parts: {
    line: { description: "Each line of the rule." },
    label: { description: "The text in the middle." },
  },
  cssVars: { ...MM_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      :host {
        align-self: stretch;
      }
      .root {
        height: 100%;
      }
      .rule {
        display: flex;
        align-items: center;
        gap: 1.5ch;
        padding-block: 8px;
      }
      .rule.vertical {
        flex-direction: column;
        height: 100%;
        min-height: 24px;
        padding-block: 0;
        padding-inline: 8px;
      }
      .line {
        flex: 1 1 0;
        min-width: 2ch;
        height: 4px;
        background-image: repeating-linear-gradient(
          90deg,
          var(--g-ink3) 0 0.6ch,
          transparent 0.6ch 1ch
        );
        background-size: 100% 2px;
        background-position: 0 50%;
        background-repeat: no-repeat;
      }
      .vertical .line {
        min-width: 0;
        min-height: 8px;
        width: 4px;
        height: auto;
        background-size: 2px 100%;
        background-position: 50% 0;
        background-image: repeating-linear-gradient(
          180deg,
          var(--g-ink3) 0 6px,
          transparent 6px 10px
        );
      }
      .label {
        flex: none;
        font-size: 12.5px;
        font-weight: 800;
        white-space: nowrap;
        color: var(--g-ink2);
      }
      .label::before {
        content: "/ " / "";
        font-weight: 400;
        color: var(--g-ink3);
      }
      .label::after {
        content: " /" / "";
        font-weight: 400;
        color: var(--g-ink3);
      }
      .vertical .label {
        writing-mode: horizontal-tb;
      }
    `,
  ],
  render: (props, context) => {
    const { part } = context;
    const root = useRef<HTMLDivElement>(null);
    const label = givenText(props.label);
    const vertical = props.orientation === "vertical";
    return (
      <div class={rootClass(props.theme, "root")} ref={root}>
        <div
          class={cx("rule", vertical && "vertical")}
          role="separator"
          aria-orientation={vertical ? "vertical" : "horizontal"}
          aria-label={label}
        >
          <span class="line" part={part("line")} aria-hidden="true" />
          {label === undefined ? null : (
            <span class="label" part={part("label")} aria-hidden="true">
              {label}
            </span>
          )}
          <span class="line" part={part("line")} aria-hidden="true" />
        </div>
      </div>
    );
  },
});
