/**
 * Chip (`cb-chip`): a small key that is either on or off.
 *
 * - a pill with a thick outline on a short edge: a press pushes it down; turning on, it turns
 *   lime, grows by exactly the width of a check that pops in, and throws a few stars;
 * - a real toggle button (`aria-pressed`); `pressed` from the page moves it, a press by the
 *   visitor emits `change`;
 * - `plain` makes it a plain action instead (a suggestion, a recent search): it emits `press`
 *   and keeps no state; `icon` puts a small icon before its text;
 * - focusing the element focuses the chip, so a parent can move the focus to it.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { Burst, burstStyles, useBurst } from "../../../shared/burst";
import { css, cx } from "../../../shared/css";
import { Icon, ICON_NAMES, iconStyles } from "../../../shared/icons";
import { useOwnedState } from "../../../shared/state";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

export default defineTaggorComponent({
  name: "cb-chip",
  tag: "cb-chip",
  title: "Chip",
  description:
    "A small key that is on or off: it presses down, and turning on it goes lime, grows to fit a check that pops in and throws a few stars. As a plain chip it is a small action.",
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
  cssVars: { ...CB_CSS_VARS },
  delegatesFocus: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    burstStyles,
    css`
      .root {
        position: relative;
        display: grid;
        padding-bottom: 3px;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        height: 36px;
        padding: 0 15px;
        font: inherit;
        font-family: var(--g-round);
        font-size: 14px;
        font-weight: 800;
        white-space: nowrap;
        color: var(--g-ink);
        background-color: var(--g-cap);
        border: var(--g-bw) solid var(--g-edge);
        border-radius: var(--g-pill);
        box-shadow: 0 3px 0 var(--g-edge);
        cursor: pointer;
        transition:
          transform 0.07s ease-out,
          box-shadow 0.07s ease-out,
          background-color 0.15s linear,
          color 0.15s linear;
      }
      .chip:hover {
        transform: translateY(-1px);
      }
      .chip:active {
        transform: translateY(3px);
        box-shadow: 0 0 0 var(--g-edge);
      }
      .chip.on {
        color: var(--g-on-play);
        background-color: var(--g-lime);
      }
      .chip[disabled] {
        color: var(--g-ink3);
        background-color: var(--g-well);
        border-color: var(--g-line);
        box-shadow: none;
        cursor: not-allowed;
        transform: translateY(3px);
      }
      /* A column that opens from 0 to its content: the chip grows by exactly the check's width. */
      .slot {
        display: grid;
        grid-template-columns: 0fr;
        transition: grid-template-columns 0.45s var(--g-pop);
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
        stroke-width: 2.8;
        stroke-linecap: round;
        stroke-linejoin: round;
        transform: scale(0) rotate(-30deg);
        transition: transform 0.4s var(--g-pop);
      }
      .chip.on .fold svg {
        transform: scale(1) rotate(0deg);
      }
      .lead {
        margin-inline-end: 6px;
        font-size: 13px;
        color: var(--g-ink2);
      }
    `,
  ],
  render: (props, context) => {
    // The page owns the state: a new `pressed` moves the chip.
    const [pressed, setPressed] = useOwnedState(props.pressed);
    const on = pressed && !props.plain;
    const stars = useBurst(on);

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
                  <path d="M2.6 7.4l2.8 2.8 6-6.4" />
                </svg>
              </span>
            </span>
          )}
          {props.label}
        </button>
        <Burst play={stars} kind="stars" count={5} reach={26} />
      </span>
    );
  },
});
