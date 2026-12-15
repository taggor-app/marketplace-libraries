/**
 * Chip (`nd-chip`): a small pill that is either on or off.
 *
 * - turning on, the chip grows by exactly the width of a check, which slides in and draws itself;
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
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

export default defineTaggorComponent({
  name: "nd-chip",
  tag: "nd-chip",
  title: "Chip",
  description:
    "A pill that is on or off: turning on, it grows to fit a check that slides in. As a plain chip it is a small action.",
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
  cssVars: { ...ND_CSS_VARS },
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
        height: 36px;
        padding: 0 14px;
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        letter-spacing: -0.005em;
        white-space: nowrap;
        color: var(--g-ink);
        background-color: transparent;
        border: 0;
        border-radius: var(--g-pill);
        box-shadow: inset 0 0 0 1.5px var(--g-line);
        cursor: pointer;
        transition:
          transform 0.4s var(--g-spring),
          color 0.2s linear,
          background-color 0.25s var(--g-out),
          box-shadow 0.25s var(--g-out);
      }
      .chip:hover {
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1.5px var(--g-ink3);
      }
      .chip:active {
        transform: scale(0.94);
        transition-duration: 0.12s;
      }
      .chip.on {
        color: var(--g-a-text);
        background-color: var(--g-a-soft);
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--g-a) 55%, transparent);
      }
      .chip.on:hover {
        background-color: var(--g-a-hover);
      }
      .chip[disabled] {
        opacity: 0.5;
        cursor: not-allowed;
        transform: none;
      }
      /* A column that opens from 0 to its content: the chip grows by exactly the check's width. */
      .slot {
        display: grid;
        grid-template-columns: 0fr;
        transition: grid-template-columns 0.5s var(--g-spring);
      }
      .chip.on .slot {
        grid-template-columns: 1fr;
      }
      .fold {
        min-width: 0;
        overflow: hidden;
      }
      .fold svg {
        display: block;
        width: 14px;
        height: 14px;
        margin-inline-end: 6px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
        transform: translateX(calc(-12px * var(--nd-dir)));
        transition: transform 0.5s var(--g-spring);
      }
      .chip.on .fold svg {
        transform: translateX(0);
      }
      .check {
        stroke-dasharray: 12;
        stroke-dashoffset: 12;
        transition: stroke-dashoffset 0.15s linear;
      }
      .chip.on .check {
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.4s 0.12s var(--g-out);
      }
      .lead {
        margin-inline-end: 6px;
        font-size: 13px;
        color: var(--g-ink3);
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
            <span class="slot" aria-hidden="true">
              <span class="fold">
                <svg viewBox="0 0 14 14">
                  <path class="check" d="M2.6 7.4l2.8 2.8 6-6.4" pathLength={12} />
                </svg>
              </span>
            </span>
          )}
          {props.label}
        </button>
      </span>
    );
  },
});
