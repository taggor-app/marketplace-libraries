/**
 * Check list (`nd-check-list`): a list of short lines, each with a check.
 *
 * - the lines the list starts with show their checks at once; a line added later draws its check,
 *   so a list that changes (the features of another plan) redraws only what is new;
 * - a real `<ul>`, so a screen reader announces how many items it has;
 * - `columns` lays the lines in two columns when the list is at least 400px wide;
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { CheckDisc } from "../../../shared/icons";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

export default defineTaggorComponent({
  name: "nd-check-list",
  tag: "nd-check-list",
  title: "Check list",
  description: "A list of short lines, each with a check; a line added later draws its check.",
  props: {
    items: prop.array({
      description: "The lines of the list.",
      items: { type: "string", minLength: 1, maxLength: 120 },
      maxItems: 12,
      default: [],
    }),
    columns: prop.number({
      integer: true,
      min: 1,
      max: 2,
      default: 1,
      description: "Two lays the lines in two columns where the list is wide enough.",
    }),
    label: prop.string({
      maxLength: 80,
      description: "What the list is, read by screen readers (for example: Included).",
    }),
    theme: THEME_PROP,
  },
  parts: { item: { description: "Each line of the list." } },
  cssVars: { ...ND_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      :host {
        container-type: inline-size;
      }
      .list {
        display: grid;
        align-content: start;
        gap: 9px;
        margin: 0;
        padding: 0;
        list-style: none;
        font-size: 14px;
      }
      .list li {
        display: grid;
        grid-template-columns: 18px 1fr;
        gap: 8px;
        align-items: start;
      }
      .list svg {
        width: 18px;
        height: 18px;
        margin-top: 1px;
        fill: none;
        stroke: var(--g-a-text);
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .list circle {
        fill: var(--g-a-soft);
        stroke: none;
      }
      .list path {
        stroke-dasharray: 12;
      }
      /* An animation, not a transition: it plays for a line as it is added. */
      .list .fresh path {
        animation: draw 0.5s var(--g-out) backwards;
        animation-delay: calc(var(--row) * 70ms + 120ms);
      }
      @keyframes draw {
        from {
          stroke-dashoffset: 12;
        }
      }
      @container (min-width: 400px) {
        .list.two {
          grid-template-columns: 1fr 1fr;
        }
      }
    `,
  ],
  render: (props, context) => {
    // A line keeps its check while it stays in the list; the same line twice is two rows.
    const keys = props.items.map(
      (item, row) => `${item}#${props.items.indexOf(item) === row ? 0 : row}`,
    );
    // The lines of the first render show at once; one that was not there before draws its check.
    const known = useRef<ReadonlySet<string> | undefined>(undefined);
    const before = known.current;
    known.current = new Set(keys);
    return (
      <ul
        class={rootClass(props.theme, "list", props.columns === 2 && "two")}
        aria-label={props.label}
      >
        {props.items.map((item, row) => (
          <li
            key={keys[row]}
            class={before !== undefined && !before.has(keys[row] ?? "") ? "fresh" : undefined}
            part={context.part("item")}
            style={{ "--row": String(row) }}
          >
            <CheckDisc />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    );
  },
});
