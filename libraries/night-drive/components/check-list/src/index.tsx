/**
 * Check list (`nd-check-list`): a list of short lines, each with a check that draws itself the
 * first time the list is seen, one after the other.
 *
 * - a line added later draws its check too, so a list that changes (the features of another
 *   plan) redraws only what is new;
 * - a real `<ul>`, so a screen reader announces how many items it has;
 * - `columns` lays the lines in two columns when the list is at least 400px wide;
 * - a parent staggers several lists by setting `--nd-i` on each (the first check of list 2 then
 *   starts after list 1).
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { CheckDisc } from "../../../shared/icons";
import { useSeen } from "../../../shared/motion";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

export default defineTaggorComponent({
  name: "nd-check-list",
  tag: "nd-check-list",
  title: "Check list",
  description:
    "A list of short lines whose checks draw themselves one after the other on first sight.",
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
      /* An animation, not a transition: it plays for every line as it is added, also later. */
      .list path {
        stroke-dasharray: 12;
        animation: draw 0.5s var(--g-out) backwards;
        animation-delay: calc(var(--nd-i, 0) * 90ms + var(--row) * 70ms + 350ms);
      }
      .list.late path {
        animation-delay: calc(var(--row) * 70ms + 120ms);
      }
      .nd-wait path {
        animation-play-state: paused;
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
    const root = useRef<HTMLUListElement>(null);
    const seen = useSeen(root);
    // After the entrance, a new line draws its check soon after it appears, not on the stagger.
    const entered = useRef(false);
    useEffect(() => {
      if (seen) entered.current = true;
    }, [seen]);
    return (
      <ul
        class={rootClass(
          props.theme,
          seen,
          "list",
          props.columns === 2 && "two",
          entered.current && "late",
        )}
        ref={root}
        aria-label={props.label}
      >
        {props.items.map((item, row) => (
          // A line keeps its check while it stays in the list; the same line twice is two rows.
          <li
            key={`${item}#${props.items.indexOf(item) === row ? 0 : row}`}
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
