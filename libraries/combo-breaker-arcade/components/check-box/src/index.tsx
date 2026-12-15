/**
 * Check box (`cb-check-box`): one box to tick, for a consent or a single option.
 *
 * - a small arcade key: a press pushes it onto its edge, ticking floods it lime, pops the check in
 *   and throws a few stars; unticking takes it back;
 * - a real `role="checkbox"` button: the box and its label are one target, Space ticks it;
 * - a form field: inside a `<form>` it submits `value` (`on` by default) under the element's
 *   `name` while ticked, and with `required` an unticked box holds the form back;
 * - the `label` slot takes rich content (a sentence with a link to the terms) in place of the
 *   `label` text.
 */
import { defineTaggorComponent, prop, useSlot } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { Burst, burstStyles, useBurst } from "../../../shared/burst";
import { css, cx } from "../../../shared/css";
import { describedBy, DISABLED_PROP, useFieldCheck } from "../../../shared/fields";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "cb-check-box",
  tag: "cb-check-box",
  title: "Check box",
  description:
    "One box to tick, for a consent or a single option: a small key that presses down, turns lime with a popping check and a few stars, and a required box holds its form back.",
  props: {
    checked: prop.boolean({ description: "Whether the box starts ticked." }),
    label: prop.string({ maxLength: 160, description: "What the box is about." }),
    hint: prop.string({ maxLength: 160, description: "A line under the label." }),
    value: prop.string({
      maxLength: 80,
      default: "on",
      description: "What a ticked box submits with its form.",
    }),
    required: prop.boolean({ description: "The box must be ticked to send its form." }),
    error: prop.string({
      maxLength: 160,
      description: "A problem found by the page (a refusal from the server); shown under the box.",
    }),
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor ticked or unticked the box.",
      detail: { type: "object", fields: { checked: { type: "boolean" } }, required: ["checked"] },
      composed: false,
    },
  },
  slots: {
    label: {
      description: "Rich content for the label (a sentence with a link), in place of label.",
    },
  },
  parts: {
    box: { description: "The box that gets ticked." },
    label: { description: "The label." },
  },
  cssVars: { ...CB_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    burstStyles,
    css`
      .row {
        display: flex;
        align-items: flex-start;
        gap: 12px;
      }
      .main {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        margin: -9px -9px -9px -9px;
        padding: 0;
        background-color: transparent;
        border: 0;
        cursor: pointer;
      }
      .main:focus-visible {
        outline: none;
      }
      .main[disabled] {
        cursor: not-allowed;
      }
      .box {
        position: relative;
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        margin-top: -4px;
        border: var(--g-bw) solid var(--g-edge);
        border-radius: min(9px, var(--g-r3));
        background-color: var(--g-cap);
        box-shadow:
          0 var(--g-depth) 0 var(--g-edge),
          inset 0 -3px 0 var(--g-well);
        transition:
          transform 0.07s ease-out,
          box-shadow 0.07s ease-out,
          background-color 0.15s linear;
      }
      .main:hover:not([disabled]) .box {
        transform: translateY(-1px);
      }
      .main:active:not([disabled]) .box {
        transform: translateY(var(--g-depth));
        box-shadow: 0 0 0 var(--g-edge);
      }
      .main:focus-visible .box {
        outline: 3px solid light-dark(var(--g-a-text), var(--g-lime));
        outline-offset: 4px;
      }
      .bad .box {
        border-color: var(--g-bad);
        box-shadow: 0 var(--g-depth) 0 var(--g-bad);
      }
      .on .box {
        background-color: var(--g-lime);
        box-shadow:
          0 var(--g-depth) 0 var(--g-edge),
          inset 0 -3px 0 color-mix(in oklab, var(--g-lime) 62%, #000000);
      }
      .off .box {
        background-color: var(--g-well);
        border-color: var(--g-line);
        box-shadow: none;
        transform: translateY(var(--g-depth));
      }
      .box svg {
        position: relative;
        width: 18px;
        height: 18px;
        fill: none;
        stroke: var(--g-on-play);
        stroke-width: 2.8;
        stroke-linecap: round;
        stroke-linejoin: round;
        transform: scale(0) rotate(-25deg);
        transition: transform 0.2s ease-in;
      }
      .on .box svg {
        transform: scale(1) rotate(0deg);
        transition: transform 0.45s var(--g-pop);
      }
      .text {
        display: grid;
        gap: 2px;
        min-width: 0;
        padding-top: 1px;
      }
      .label {
        font-family: var(--g-round);
        font-size: 15px;
        font-weight: 700;
        line-height: 1.45;
        cursor: pointer;
      }
      .off .label {
        cursor: not-allowed;
        color: var(--g-ink2);
      }
      .hint,
      .err {
        margin: 0;
        font-size: 13px;
        line-height: 1.4;
        color: var(--g-ink2);
      }
      .err {
        font-weight: 700;
        color: var(--g-bad);
        animation: in 0.4s var(--g-pop);
      }
      .err::before {
        content: "";
        display: inline-block;
        width: 8px;
        height: 8px;
        margin-inline-end: 7px;
        vertical-align: 1px;
        border-radius: 2px;
        background-color: currentColor;
        transform: rotate(45deg);
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(-5px);
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const control = useRef<HTMLButtonElement>(null);
    // The page owns the starting state: a new `checked` attribute moves the box.
    const [checked, setChecked] = useOwnedState(props.checked);
    // The box's own complaint shows once the visitor has left it unticked.
    const [touched, setTouched] = useState(false);
    const rich = useSlot("label").hasContent;
    const stars = useBurst(checked);

    const label = givenText(props.label);
    const hint = givenText(props.hint);
    const { disabled, error } = useFieldCheck({
      value: checked ? props.value : null,
      anchor: control,
      given: props.error,
      missing: props.required && !checked,
      shown: touched,
      required: t("required"),
      disabled: props.disabled,
    });
    const press = () => {
      if (disabled) return;
      setChecked(!checked);
      setTouched(true);
      emit("change", { checked: !checked });
    };

    return (
      <div class={rootClass(props.theme, disabled && "cb-off off")} ref={root}>
        <div class={cx("row", checked && "on", error !== undefined && "bad")}>
          <button
            type="button"
            role="checkbox"
            class="main"
            ref={control}
            aria-checked={checked ? "true" : "false"}
            aria-labelledby="label"
            aria-describedby={describedBy(error, hint)}
            aria-required={props.required ? "true" : undefined}
            aria-invalid={error === undefined ? undefined : "true"}
            disabled={disabled}
            onClick={press}
            onBlur={() => {
              setTouched(true);
            }}
          >
            <span class="box" part={part("box")}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3.6 8.4l2.9 2.9 5.9-6.4" />
              </svg>
            </span>
            <Burst play={stars} kind="stars" count={7} reach={30} />
          </button>
          <div class="text">
            {/* A press on the words ticks the box, as on a native label; a link inside keeps its own press. */}
            <span
              class="label"
              id="label"
              part={part("label")}
              onClick={(event) => {
                if ((event.target as Element).closest("a, button") === null) press();
              }}
            >
              {rich ? <slot name="label" /> : label}
            </span>
            {hint === undefined ? null : (
              <p class="hint" id="hint">
                {hint}
              </p>
            )}
            {error === undefined ? null : (
              <p class="err" id="err" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  },
});
