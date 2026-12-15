/**
 * Toggle switch (`mm-toggle-switch`): a switch for one setting.
 *
 * - the track is two character cells, `0` and `1`; an inverted block of ink jumps onto the cell
 *   that holds, in three steps (the cells are drawn by CSS and hidden from screen readers: the
 *   role and `aria-checked` carry the state);
 * - a real `role="switch"` button: the whole row is the target, Space and Enter flip it;
 * - a form field: inside a `<form>` it submits `on` under the element's `name` while it is on.
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import { flip } from "./switch";

export default defineTaggorComponent({
  name: "mm-toggle-switch",
  tag: "mm-toggle-switch",
  title: "Toggle switch",
  description:
    "A switch for one setting: two cells, 0 and 1, and an inverted block that jumps onto the one that holds.",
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
  cssVars: { ...MM_CSS_VARS },
  formAssociated: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        container-type: inline-size;
      }
      .main {
        --h: 28px;
        --f: 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 2ch;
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
        --f: 9px;
        min-height: 28px;
      }
      .main.sm {
        --h: 22px;
        --f: 10.5px;
        min-height: 36px;
      }
      .main.lg {
        --h: 34px;
        --f: 14px;
        min-height: 56px;
      }
      .main.xl {
        --h: 40px;
        --f: 16px;
        min-height: 66px;
      }
      .main:focus-visible {
        outline: none;
      }
      .main:focus-visible .track {
        outline: 2px dashed var(--g-ink);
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
        font-size: 14.5px;
        font-weight: 700;
        line-height: 1.4;
      }
      .main.xs .label {
        font-size: 12px;
      }
      .main.sm .label {
        font-size: 13px;
      }
      .main.lg .label {
        font-size: 16px;
      }
      .main.xl .label {
        font-size: 17px;
      }
      .hint {
        font-size: 12.5px;
        line-height: 1.45;
        color: var(--g-ink2);
      }
      /* The track is two cells, 0 and 1; an inverted block jumps onto the one that holds. */
      .track {
        position: relative;
        flex: none;
        display: grid;
        grid-template-columns: 1fr 1fr;
        width: calc(var(--h) * 2.3);
        height: var(--h);
        font-size: var(--f);
        font-weight: 800;
        line-height: 1;
        border: var(--g-bw) solid var(--g-ink);
        border-radius: var(--g-r);
      }
      .track::before,
      .track::after {
        position: relative;
        z-index: 1;
        display: grid;
        place-items: center;
      }
      .track::before {
        content: "0" / "";
        color: var(--g-on-a);
      }
      .track::after {
        content: "1" / "";
        color: var(--g-ink3);
      }
      .main.on .track::before {
        color: var(--g-ink3);
      }
      .main.on .track::after {
        color: var(--g-on-a);
      }
      .thumb {
        position: absolute;
        inset-block: 2px;
        inset-inline-start: 2px;
        width: calc(50% - 2px);
        border-radius: var(--g-r3);
        background-color: var(--g-ink);
      }
      .main.on .thumb {
        translate: calc(100% * var(--mm-dir)) 0;
      }
      .main:hover:not([disabled]) .track {
        box-shadow: inset 0 0 0 1px var(--g-ink);
      }
      @container (max-width: 300px) {
        .main {
          gap: 1ch;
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
            <span class="thumb" />
          </span>
        </button>
      </div>
    );
  },
});
