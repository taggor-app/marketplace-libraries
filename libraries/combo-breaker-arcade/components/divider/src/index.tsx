/**
 * Divider (`cb-divider`): a rule between content.
 *
 * - a thick rounded bar in the edge color, in two lines around the optional label;
 * - an optional `label` sits in the middle on a chunky outlined pill ("Or");
 * - `orientation`: across the content (horizontal) or between the items of a row (vertical);
 * - a real `role="separator"`, named by its label; the drawing is hidden from screen readers.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

const ORIENTATIONS = ["horizontal", "vertical"] as const;

export default defineTaggorComponent({
  name: "cb-divider",
  tag: "cb-divider",
  title: "Divider",
  description:
    "A rule between content: a thick rounded bar in the edge color, with an optional label on a chunky pill.",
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
  cssVars: { ...CB_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        height: 100%;
      }
      .rule {
        display: flex;
        align-items: center;
        gap: 12px;
        padding-block: 8px;
      }
      .rule.vertical {
        flex-direction: column;
        height: 100%;
        min-height: 32px;
        padding-block: 0;
        padding-inline: 8px;
      }
      .line {
        flex: 1 1 0;
        height: 4px;
        border-radius: var(--g-pill);
        background-color: var(--g-edge);
        transition: transform 0.7s var(--g-pop);
      }
      .vertical .line {
        width: 4px;
        height: auto;
        min-height: 12px;
      }
      .first {
        transform-origin: 100% 50%;
      }
      .last {
        transform-origin: 0 50%;
      }
      .first:dir(rtl) {
        transform-origin: 0 50%;
      }
      .last:dir(rtl) {
        transform-origin: 100% 50%;
      }
      .vertical .first {
        transform-origin: 50% 100%;
      }
      .vertical .last {
        transform-origin: 50% 0;
      }
      .label {
        flex: none;
        padding: 3px 12px;
        font-family: var(--g-round);
        font-size: 13px;
        font-weight: 900;
        letter-spacing: 0.02em;
        white-space: nowrap;
        color: var(--g-ink);
        background-color: var(--g-cap);
        border: 2px solid var(--g-edge);
        border-radius: var(--g-pill);
        box-shadow: 0 2px 0 var(--g-edge);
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
          <span class="line first" part={part("line")} aria-hidden="true" />
          {label === undefined ? null : (
            <span class="label" part={part("label")} aria-hidden="true">
              {label}
            </span>
          )}
          <span class="line last" part={part("line")} aria-hidden="true" />
        </div>
      </div>
    );
  },
});
