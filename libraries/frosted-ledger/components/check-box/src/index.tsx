/**
 * Check box (`fl-check-box`): one box to tick, for a consent or a single option.
 *
 * - a small well with an edge at 3:1; ticked, a cobalt pane wipes in from the start of the box,
 *   lit along its top, and the check draws itself; unticking reverses it;
 * - a real `role="checkbox"` button: the box and its label are one target, Space ticks it;
 * - a form field: inside a `<form>` it submits `value` (`on` by default) under the element's
 *   `name` while ticked, and with `required` an unticked box holds the form back;
 * - the `label` slot takes rich content (a sentence with a link to the terms) in place of the
 *   `label` text;
 * - for a list of options to tick, use several boxes, or `fl-radio-group` for one choice among
 *   many.
 */
import { defineTaggorComponent, prop, useSlot } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { describedBy, DISABLED_PROP, useFieldCheck } from "../../../shared/fields";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "fl-check-box",
  tag: "fl-check-box",
  title: "Check box",
  description:
    "One box to tick, for a consent or a single option: the accent floods the box, the check draws itself, and a required box holds its form back.",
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
  cssVars: { ...FL_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .row {
        display: flex;
        align-items: flex-start;
        gap: 12px;
      }
      .main {
        flex: none;
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        margin: -11px;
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
        width: 24px;
        height: 24px;
        border-radius: min(6px, var(--g-r3));
        background-color: var(--g-well);
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-edge);
        outline: 1px solid transparent;
        outline-offset: -1px;
        transition:
          box-shadow 0.3s linear,
          transform 0.5s var(--g-spring);
      }
      .main:hover:not([disabled]) .box {
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-a);
      }
      .main:active:not([disabled]) .box {
        transform: scale(0.92);
      }
      .main:focus-visible .box {
        outline: 2px solid var(--g-a-text);
        outline-offset: 3px;
      }
      .bad .box {
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-bad);
      }
      /* The accent wipes across the box from its start edge. */
      .fill {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background-color: var(--g-a);
        box-shadow:
          inset 0 1px 0 rgb(255 255 255 / 0.3),
          0 4px 10px -4px var(--g-a-glow);
        clip-path: inset(0 100% 0 0);
        transition: clip-path 0.2s var(--g-out);
      }
      .fill:dir(rtl) {
        clip-path: inset(0 0 0 100%);
      }
      .on .fill {
        clip-path: inset(0 0 0 0);
        transition: clip-path 0.3s var(--g-out);
      }
      .box svg {
        position: relative;
        width: 16px;
        height: 16px;
        fill: none;
        stroke: var(--g-on-a);
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .check {
        stroke-dasharray: 12;
        stroke-dashoffset: 12;
        transition: stroke-dashoffset 0.14s linear;
      }
      .on .check {
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.34s 0.14s var(--g-out);
      }
      .text {
        display: grid;
        gap: 2px;
        min-width: 0;
        padding-top: 1px;
      }
      .label {
        font-size: 15px;
        font-weight: 550;
        line-height: 1.45;
        cursor: pointer;
      }
      .off .label {
        cursor: not-allowed;
      }
      .hint,
      .err {
        margin: 0;
        font-size: 13px;
        line-height: 1.4;
        color: var(--g-ink2);
      }
      .err {
        font-weight: 550;
        color: var(--g-bad);
        animation: in 0.35s var(--g-out);
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(-4px);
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
      <div class={rootClass(props.theme, disabled && "fl-off off")} ref={root}>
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
              <span class="fill" />
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path class="check" d="M3.6 8.4l2.9 2.9 5.9-6.4" pathLength={12} />
              </svg>
            </span>
          </button>
          <div class="text">
            {/* A press on the words ticks the box, as on a native label; a link inside keeps its
                own press. */}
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
