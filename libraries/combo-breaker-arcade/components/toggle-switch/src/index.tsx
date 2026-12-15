/**
 * Toggle switch (`cb-toggle-switch`): a switch for one setting.
 *
 * - a pill track sunk in a well, with a round thumb that has eyes: they look the way the thumb
 *   travels, it hops across with a spring, squashes under a press and smiles when the switch is
 *   on, while the accent fills the track;
 * - a real `role="switch"` button: the whole row is the target, Space and Enter flip it;
 * - a form field: inside a `<form>` it submits `on` under the element's `name` while it is on.
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import { flip } from "./switch";

export default defineTaggorComponent({
  name: "cb-toggle-switch",
  tag: "cb-toggle-switch",
  title: "Toggle switch",
  description:
    "A switch for one setting: a round thumb with eyes looks the way it goes, hops across the track with a spring and smiles when the switch is on, as the accent fills the track.",
  props: {
    checked: prop.boolean({ description: "Whether the switch starts on." }),
    label: prop.string({ maxLength: 60, description: "The setting's name." }),
    hint: prop.string({
      maxLength: 120,
      description: "A line under the label.",
    }),
    size: sizeProp(CONTROL_PX, "tall (the row)"),
    disabled: DISABLED_PROP,
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor flipped the switch.",
      detail: { type: "object", fields: { checked: { type: "boolean" } }, required: ["checked"] },
      composed: false,
    },
  },
  parts: {
    switch: { description: "The whole row: texts and track." },
    track: { description: "The track the thumb travels in." },
  },
  cssVars: { ...CB_CSS_VARS },
  formAssociated: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        container-type: inline-size;
      }
      .main {
        --h: 32px;
        --w: 58px;
        --k: calc(var(--h) - 10px);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        width: 100%;
        min-height: 46px;
        padding: 0;
        font: inherit;
        color: inherit;
        text-align: start;
        background-color: transparent;
        border: 0;
        cursor: pointer;
      }
      .main.xs {
        --h: 20px;
        --w: 36px;
        min-height: 28px;
      }
      .main.sm {
        --h: 26px;
        --w: 46px;
        min-height: 36px;
      }
      .main.lg {
        --h: 38px;
        --w: 68px;
        min-height: 56px;
      }
      .main.xl {
        --h: 44px;
        --w: 80px;
        min-height: 66px;
      }
      .main:focus-visible {
        outline: none;
      }
      .main:focus-visible .track {
        outline: 3px solid light-dark(var(--g-a-text), var(--g-lime));
        outline-offset: 4px;
      }
      .main[disabled] {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .text {
        display: grid;
        gap: 1px;
        min-width: 0;
      }
      .label {
        font-family: var(--g-round);
        font-size: 15px;
        font-weight: 800;
        line-height: 1.35;
      }
      .main.xs .label {
        font-size: 13px;
      }
      .main.sm .label {
        font-size: 14px;
      }
      .main.lg .label {
        font-size: 16.5px;
      }
      .main.xl .label {
        font-size: 18px;
      }
      .hint {
        font-size: 13px;
        line-height: 1.4;
        color: var(--g-ink2);
      }
      .track {
        position: relative;
        flex: none;
        width: var(--w);
        height: var(--h);
        border: var(--g-bw) solid var(--g-edge);
        border-radius: var(--g-pill);
        background-color: var(--g-well);
        box-shadow: inset 0 3px 0 color-mix(in oklab, var(--g-edge) 16%, transparent);
        transition: background-color 0.25s linear;
      }
      .main.on .track {
        background-color: var(--g-a);
        box-shadow: inset 0 3px 0 var(--g-a-edge);
      }
      /* The thumb keeps its white face in both themes, with a hard edge under it. */
      .thumb {
        position: absolute;
        top: 1px;
        inset-inline-start: 1px;
        width: var(--k);
        height: var(--k);
        border: var(--g-bw) solid var(--g-edge);
        border-radius: var(--g-pill);
        background-color: #ffffff;
        box-shadow: 0 3px 0 var(--g-edge);
        transition: transform 0.5s var(--g-pop);
      }
      .main.on .thumb {
        transform: translateX(calc((var(--w) - var(--k) - 2 * var(--g-bw) - 2px) * var(--cb-dir)));
      }
      .main:active:not([disabled]) .thumb {
        transform: scale(1.12, 0.84);
      }
      .main.on:active:not([disabled]) .thumb {
        transform: translateX(calc((var(--w) - var(--k) - 2 * var(--g-bw) - 2px) * var(--cb-dir)))
          scale(1.12, 0.84);
      }
      /* A block, so the face fills the thumb at every size instead of sitting on a line of text. */
      .face {
        display: block;
        width: 100%;
        height: 100%;
        fill: #1d1641;
        stroke: #1d1641;
      }
      .eyes {
        stroke: none;
        transform: translateX(calc(-1.5px * var(--cb-dir)));
        transition: transform 0.45s var(--g-pop);
      }
      .main.on .eyes {
        transform: translateX(calc(1.5px * var(--cb-dir)));
      }
      .smile {
        fill: none;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-dasharray: 8;
        stroke-dashoffset: 8;
        transition: stroke-dashoffset 0.2s linear;
      }
      .main.on .smile {
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.35s 0.25s var(--g-out);
      }
      @container (max-width: 300px) {
        .main {
          gap: 12px;
        }
      }
      @media (forced-colors: active) {
        .thumb {
          background-color: Canvas;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    // The page owns the starting state: a new `checked` attribute moves the switch.
    const [checked, setChecked] = useOwnedState(props.checked);

    const label = givenText(props.label);
    const hint = givenText(props.hint);
    const field = useFormField({ value: checked ? "on" : null });
    const disabled = props.disabled || field.disabled;
    const press = () => {
      const next = flip(checked, disabled);
      if (next === checked) return;
      setChecked(next);
      emit("change", { checked: next });
    };

    return (
      <div class={rootClass(props.theme, "root")} ref={root}>
        <button
          type="button"
          role="switch"
          class={cx("main", props.size !== "md" && props.size, checked && "on")}
          part={part("switch")}
          aria-checked={checked ? "true" : "false"}
          aria-labelledby="label"
          aria-describedby={hint === undefined ? undefined : "hint"}
          disabled={disabled}
          onClick={press}
        >
          <span class="text">
            <span class="label" id="label">
              {label}
            </span>
            {hint === undefined ? null : (
              <span class="hint" id="hint">
                {hint}
              </span>
            )}
          </span>
          <span class="track" part={part("track")} aria-hidden="true">
            <span class="thumb">
              <svg class="face" viewBox="0 0 16 16">
                <g class="eyes">
                  <circle cx="5.6" cy="6.6" r="1.5" />
                  <circle cx="10.4" cy="6.6" r="1.5" />
                </g>
                <path class="smile" d="M5.6 10.2q2.4 2.2 4.8 0" pathLength={8} />
              </svg>
            </span>
          </span>
        </button>
      </div>
    );
  },
});
