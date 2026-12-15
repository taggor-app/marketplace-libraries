/**
 * Chip (`mm-chip`): a small tag that is either on or off.
 *
 * - it reads `#label`; turning on, it inverts into a block of ink and the `#` becomes a `*`
 *   (drawn by CSS, hidden from screen readers: `aria-pressed` carries the state);
 * - a real toggle button (`aria-pressed`); `pressed` from the page moves it, a press by the
 *   visitor emits `change`;
 * - `plain` makes it a plain action instead (a suggestion, a recent search): it emits `press`
 *   and keeps no state; `icon` puts a small icon before its text;
 * - focusing the element focuses the chip, so a parent can move the focus to it.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { Icon, ICON_NAMES, iconStyles } from "../../../shared/icons";
import { useOwnedState } from "../../../shared/state";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

export default defineTaggorComponent({
  name: "mm-chip",
  tag: "mm-chip",
  title: "Chip",
  description:
    "A #tag that is on or off: turning on, it inverts into a block of ink and its # becomes a *. As a plain chip it is a small action.",
  props: {
    label: prop.string({ maxLength: 40, description: "The chip's text." }),
    pressed: prop.boolean({ description: "Whether the chip is on." }),
    plain: prop.boolean({
      description: "Makes the chip an action: it emits press and never stays on.",
    }),
    icon: prop.enum({
      values: [...ICON_NAMES, "none"],
      default: "none",
      description: "A small icon before the text of a plain chip.",
    }),
    disabled: prop.boolean({ description: "The chip cannot be pressed." }),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor turned the chip on or off.",
      detail: { type: "object", fields: { pressed: { type: "boolean" } }, required: ["pressed"] },
      composed: false,
    },
    press: {
      description: "The visitor pressed a plain chip.",
      detail: { type: "object", fields: {} },
      composed: false,
    },
  },
  parts: { chip: { description: "The chip." } },
  cssVars: { ...MM_CSS_VARS },
  delegatesFocus: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    css`
      .root {
        display: grid;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        height: 32px;
        padding: 0 1.2ch;
        font: inherit;
        font-size: 13px;
        font-weight: 700;
        white-space: nowrap;
        color: var(--g-ink);
        background-color: transparent;
        border: var(--g-bw) solid var(--g-line);
        border-radius: var(--g-r);
        cursor: pointer;
        transition:
          color var(--g-snap),
          background-color var(--g-snap),
          border-color var(--g-snap);
      }
      .chip:hover:not([disabled]) {
        border-color: var(--g-ink);
      }
      .chip:active:not([disabled]) {
        translate: 0 1px;
      }
      /* On, the chip inverts: a block of ink, and its # turns into a *. */
      .chip.on {
        color: var(--g-on-a);
        background-color: var(--g-ink);
        border-color: var(--g-ink);
      }
      .chip[disabled] {
        color: var(--g-ink3);
        border-style: dashed;
        cursor: not-allowed;
      }
      .slot {
        display: inline-block;
        width: 1ch;
        margin-inline-end: 0.3ch;
      }
      .slot::before {
        content: "#" / "";
        color: var(--g-ink3);
      }
      .chip.on .slot::before {
        content: "*" / "";
        color: inherit;
      }
      .lead {
        margin-inline-end: 0.8ch;
        font-size: 13px;
      }
    `,
  ],
  render: (props, context) => {
    // The page owns the state: a new `pressed` moves the chip.
    const [pressed, setPressed] = useOwnedState(props.pressed);
    const on = pressed && !props.plain;

    return (
      <span class={rootClass(props.theme, "root")}>
        <button
          type="button"
          class={cx("chip", on && "on")}
          part={context.part("chip")}
          aria-pressed={props.plain ? undefined : on ? "true" : "false"}
          disabled={props.disabled}
          onClick={() => {
            if (props.plain) {
              context.emit("press", {});
              return;
            }
            setPressed(!pressed);
            context.emit("change", { pressed: !pressed });
          }}
        >
          {props.plain ? (
            props.icon === "none" ? null : (
              <span class="lead">
                <Icon name={props.icon} />
              </span>
            )
          ) : (
            <span class="slot" aria-hidden="true" />
          )}
          {props.label}
        </button>
      </span>
    );
  },
});
