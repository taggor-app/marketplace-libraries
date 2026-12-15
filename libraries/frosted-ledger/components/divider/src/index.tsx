/**
 * Divider (`fl-divider`): a rule between content.
 *
 * - a groove engraved into the glass: a fine dark line with a lit line beside it, like a cut in a
 *   pane;
 * - `label` puts a short text in the middle, between two halves of the groove;
 * - horizontal, or vertical between items of a row (it takes the height its element is given);
 * - a real `role="separator"` with its orientation, named by its label when it has one.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { givenText } from "../../../shared/text";
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

const ORIENTATIONS = ["horizontal", "vertical"] as const;

export default defineTaggorComponent({
  name: "fl-divider",
  tag: "fl-divider",
  title: "Divider",
  description:
    "A rule between content: a groove engraved into the glass, across or between items of a row, with an optional label.",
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
  cssVars: { ...FL_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      :host {
        min-height: 1px;
      }
      .root {
        height: 100%;
      }
      .rule {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 8px 0;
      }
      .rule.vertical {
        flex-direction: column;
        width: auto;
        height: 100%;
        min-height: 24px;
        padding: 0 8px;
      }
      /* The groove: a dark cut and a lit edge under it. */
      .line {
        flex: 1 1 0;
        height: 6px;
        background-repeat: no-repeat;
        background-position: center;
        background-size: 100% 2px;
        background-image: linear-gradient(
          var(--g-line) 0 1px,
          light-dark(rgb(255 255 255 / 0.85), rgb(255 255 255 / 0.07)) 1px 2px
        );
      }
      .vertical .line {
        width: 6px;
        height: auto;
        min-height: 8px;
        background-size: 2px 100%;
        background-image: linear-gradient(
          90deg,
          var(--g-line) 0 1px,
          light-dark(rgb(255 255 255 / 0.85), rgb(255 255 255 / 0.07)) 1px 2px
        );
      }
      .label {
        flex: none;
        max-width: 70%;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--g-ink2);
      }
      .vertical .label {
        max-width: none;
        letter-spacing: 0.02em;
        text-transform: none;
      }
      @media (forced-colors: active) {
        .line {
          background-image: none;
          background-color: CanvasText;
          height: 1px;
        }
        .vertical .line {
          width: 1px;
        }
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
