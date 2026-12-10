/**
 * Tab panel (`nd-tab-panel`): one panel of an `nd-tab-bar`, written by the page inside the bar,
 * with its tab's label and any content (paragraphs, links, lists, pictures).
 *
 * - the bar reads its `label` for the tab and tells it where it stands (`state`): the panel on
 *   screen fades in with a short slide from the side the selection moved to, the others are
 *   hidden from sight and from assistive technology;
 * - a real `role="tabpanel"`, named after its tab and reachable with Tab while it is shown;
 * - content of the page keeps its own styles; only the outer margins give way to the panel's.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useSeen } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

/** Where a panel stands: on screen, or on the side of the panels before or after it. */
const STATES = ["after", "on", "before"] as const;

export default defineTaggorComponent({
  name: "nd-tab-panel",
  tag: "nd-tab-panel",
  title: "Tab panel",
  description:
    "One panel of a tab bar, written inside it: its label names the tab and its content can be anything; it slides in when its tab is chosen.",
  props: {
    label: prop.string({ maxLength: 30, description: "The text of its tab." }),
    state: prop.enum({
      values: [...STATES],
      default: "after",
      description:
        "Where the panel stands; the tab bar sets it (on is the panel shown), so a page leaves it out.",
    }),
    theme: THEME_PROP,
  },
  slots: {
    default: { description: "The content of the panel." },
  },
  parts: { panel: { description: "The panel." } },
  cssVars: { ...ND_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        display: grid;
      }
      .panel {
        min-width: 0;
        padding: 14px 8px 6px;
        border-radius: var(--g-r3);
        font-size: 15px;
        line-height: 1.55;
        color: var(--g-ink2);
        opacity: 0;
        visibility: hidden;
        transform: translateX(calc(18px * var(--nd-dir)));
        transition:
          opacity 0.22s linear,
          transform 0.5s var(--g-out),
          visibility 0s 0.22s;
      }
      .panel.before {
        transform: translateX(calc(-18px * var(--nd-dir)));
      }
      .panel.on {
        opacity: 1;
        visibility: visible;
        transform: translateX(0);
        transition:
          opacity 0.4s 0.1s var(--g-out),
          transform 0.6s 0.06s var(--g-spring),
          visibility 0s;
      }
      .nd-wait .panel.on {
        opacity: 0;
        transform: translateY(10px);
      }
      .panel:focus-visible {
        outline-offset: -2px;
      }
      ::slotted(:first-child) {
        margin-top: 0;
      }
      ::slotted(:last-child) {
        margin-bottom: 0;
      }
    `,
  ],
  render: (props, context) => {
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const on = props.state === "on";
    return (
      <div class={rootClass(props.theme, seen, "root")} ref={root}>
        <div
          class={cx("panel", props.state !== "after" && props.state)}
          part={context.part("panel")}
          role="tabpanel"
          aria-label={givenText(props.label)}
          aria-hidden={on ? undefined : "true"}
          tabIndex={on ? 0 : undefined}
        >
          <slot />
        </div>
      </div>
    );
  },
});
