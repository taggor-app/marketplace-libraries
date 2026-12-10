/**
 * Toggle switch (`nd-toggle-switch`): a switch for one setting.
 *
 * - the thumb stretches as it travels: its leading edge is quick, the trailing one lands late
 *   with the spring;
 * - the accent floods the track from where the thumb was, and a check draws inside the thumb;
 * - a real `role="switch"` button: the whole row is the target, Space and Enter flip it;
 * - a form field: inside a `<form>` it submits `on` under the element's `name` while it is on.
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useSeen } from "../../../shared/motion";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import { flip } from "./switch";

export default defineTaggorComponent({
  name: "nd-toggle-switch",
  tag: "nd-toggle-switch",
  title: "Toggle switch",
  description:
    "A switch for one setting: the thumb stretches as it travels, the accent floods the track and a check draws inside the thumb.",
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
  cssVars: { ...ND_CSS_VARS },
  formAssociated: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        container-type: inline-size;
      }
      .main {
        --h: 28px;
        --w: 48px;
        --k: calc(var(--h) - 6px);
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
        --h: 18px;
        --w: 32px;
        min-height: 28px;
      }
      .main.sm {
        --h: 22px;
        --w: 38px;
        min-height: 36px;
      }
      .main.lg {
        --h: 34px;
        --w: 60px;
        min-height: 56px;
      }
      .main.xl {
        --h: 40px;
        --w: 70px;
        min-height: 66px;
      }
      .main:focus-visible {
        outline: none;
      }
      .main:focus-visible .track {
        outline: 2px solid var(--g-a-text);
        outline-offset: 3px;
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
        font-size: 15px;
        font-weight: 600;
        letter-spacing: -0.005em;
        line-height: 1.35;
      }
      .main.xs .label {
        font-size: 13px;
      }
      .main.sm .label {
        font-size: 14px;
      }
      .main.lg .label {
        font-size: 16px;
      }
      .main.xl .label {
        font-size: 17px;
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
        border-radius: 999px;
        background-color: var(--g-fill2);
        box-shadow:
          inset 0 0 0 1px var(--g-line),
          0 0 0 0 transparent;
        transition: box-shadow 0.4s var(--g-out);
      }
      .main:hover:not([disabled]) .track {
        box-shadow:
          inset 0 0 0 1px var(--g-ink3),
          0 0 0 0 transparent;
      }
      .main.on .track,
      .main.on:hover:not([disabled]) .track {
        box-shadow:
          inset 0 0 0 1px transparent,
          0 8px 18px -8px var(--g-a-glow);
      }
      /* The accent grows as a circle from where the thumb rests when off, so the fill follows the thumb. */
      .fill {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background-color: var(--g-a);
        box-shadow:
          var(--g-glare),
          inset 0 -1px 0 color-mix(in oklab, #000000 14%, transparent);
        clip-path: circle(0% at calc(var(--h) / 2) 50%);
        transition: clip-path 0.45s var(--g-out);
      }
      .main.on .fill {
        clip-path: circle(150% at calc(var(--h) / 2) 50%);
      }
      /* Each edge of the thumb has its own timing: the leading edge is quick, the trailing one lands late with the spring, so the thumb stretches on the way and settles at the end. The thumb keeps the light palette in both themes: a bright thumb reads on the dark track too. */
      .thumb {
        color-scheme: light;
        position: absolute;
        top: 3px;
        bottom: 3px;
        inset-inline-start: 3px;
        inset-inline-end: calc(100% - 3px - var(--k));
        display: grid;
        place-items: center;
        border-radius: 999px;
        background-color: var(--g-raise);
        box-shadow:
          0 1px 2px color-mix(in oklab, #000000 22%, transparent),
          0 4px 10px -3px color-mix(in oklab, #000000 34%, transparent),
          inset 0 0 0 0.5px var(--g-line);
        transition:
          inset-inline-start 0.2s var(--g-out),
          inset-inline-end 0.6s var(--g-spring) 0.1s;
      }
      .main.on .thumb {
        inset-inline-start: calc(100% - 3px - var(--k));
        inset-inline-end: 3px;
        transition:
          inset-inline-start 0.6s var(--g-spring) 0.1s,
          inset-inline-end 0.2s var(--g-out);
      }
      .main:active:not([disabled]) .thumb {
        inset-inline-end: calc(100% - 3px - var(--k) * 1.28);
      }
      .main.on:active:not([disabled]) .thumb {
        inset-inline-start: calc(100% - 3px - var(--k) * 1.28);
        inset-inline-end: 3px;
      }
      .thumb svg {
        width: 62%;
        height: 62%;
        fill: none;
        stroke: var(--g-a-text);
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .check {
        stroke-dasharray: 12;
        stroke-dashoffset: 12;
        transition: stroke-dashoffset 0.16s linear;
      }
      .main.on .check {
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.36s 0.24s var(--g-out);
      }
      @container (max-width: 300px) {
        .main {
          gap: 12px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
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
      <div class={rootClass(props.theme, seen, "root")} ref={root}>
        <button
          type="button"
          role="switch"
          // Before first sight the switch shows off, so a switch that is on turns on in view.
          class={cx("main", props.size !== "md" && props.size, checked && seen && "on")}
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
            <span class="fill" />
            <span class="thumb">
              <svg viewBox="0 0 16 16">
                <path class="check" d="M3.6 8.4l2.9 2.9 5.9-6.4" pathLength={12} />
              </svg>
            </span>
          </span>
        </button>
      </div>
    );
  },
});
