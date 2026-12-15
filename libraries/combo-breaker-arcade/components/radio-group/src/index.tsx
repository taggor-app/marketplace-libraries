/**
 * Radio group (`cb-radio-group`): one choice from a short list, as plain radios.
 *
 * - each radio is a small round key on a hard edge: a press pushes it down, and the chosen one
 *   turns the accent while a white pip pops into its middle;
 * - a real radio group: one tab stop (the chosen radio, or the first), the arrow keys move the
 *   choice and wrap, Home and End jump to the ends; under `dir="rtl"` left and right swap;
 * - a form field: inside a `<form>` it submits the chosen id under the element's `name`, and with
 *   `required` a group with no choice holds its form back;
 * - `selected` from the page moves the choice; a choice by the visitor emits `change`;
 * - a disabled group stays focusable (`aria-disabled`) and refuses every choice.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { directedKey } from "../../../shared/direction";
import {
  describedBy,
  DISABLED_PROP,
  ERROR_PROP,
  FieldMessage,
  HINT_PROP,
  useFieldCheck,
} from "../../../shared/fields";
import { focusNth, rovingIndex } from "../../../shared/keys";
import { useOwnedState } from "../../../shared/state";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { indexOfId, LAYOUTS, tabStop } from "./radios";
import type { Radio } from "./radios";

export default defineTaggorComponent({
  name: "cb-radio-group",
  tag: "cb-radio-group",
  title: "Radio group",
  description:
    "One choice from a short list, as plain radios: small round keys that press down, and the chosen one turns the accent as a white pip pops in.",
  props: {
    options: prop.array({
      description: "The choices; each has an id (what is submitted), a label and an optional hint.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 60 },
          hint: { type: "string", maxLength: 100 },
        },
        required: ["id", "label"],
      },
      minItems: 1,
      maxItems: 8,
    }),
    selected: prop.string({
      maxLength: 40,
      description: "The id of the option chosen at the start; none by default.",
    }),
    label: prop.string({ maxLength: 60, description: "The group's title." }),
    hideLabel: prop.boolean({
      description:
        "Keeps the title for screen readers only, when a heading next to the group says it.",
    }),
    layout: prop.enum({
      values: [...LAYOUTS],
      default: "stack",
      description: "The radios in a column (stack) or along a line that wraps (row).",
    }),
    hint: HINT_PROP,
    required: prop.boolean({ description: "An option must be chosen to send its form." }),
    error: ERROR_PROP,
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor chose another option.",
      detail: {
        type: "object",
        fields: { selected: { type: "string", maxLength: 40 } },
        required: ["selected"],
      },
      composed: false,
    },
  },
  parts: {
    label: { description: "The group's title." },
    option: { description: "Each radio, with its label." },
  },
  cssVars: { ...CB_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      .root {
        display: grid;
        gap: 10px;
        container-type: inline-size;
      }
      .title {
        font-family: var(--g-round);
        font-size: 15px;
        font-weight: 800;
      }
      .group {
        display: grid;
        gap: 6px;
      }
      .group.row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 22px;
      }
      .radio {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 4px 0 6px;
        font: inherit;
        color: inherit;
        text-align: start;
        background-color: transparent;
        border: 0;
        cursor: pointer;
      }
      .radio:focus-visible {
        outline: none;
      }
      .radio:focus-visible .key {
        outline: 3px solid light-dark(var(--g-a-text), var(--g-lime));
        outline-offset: 4px;
      }
      .key {
        flex: none;
        display: grid;
        place-items: center;
        width: 26px;
        height: 26px;
        border: var(--g-bw) solid var(--g-edge);
        border-radius: 50%;
        background-color: var(--g-cap);
        box-shadow:
          0 3px 0 var(--g-edge),
          inset 0 -3px 0 var(--g-well);
        transition:
          transform 0.07s ease-out,
          box-shadow 0.07s ease-out,
          background-color 0.15s linear;
      }
      .radio:hover .key {
        transform: translateY(-1px);
      }
      .radio:active .key {
        transform: translateY(3px);
        box-shadow: 0 0 0 var(--g-edge);
      }
      .pip {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: #ffffff;
        box-shadow: 0 0 0 2px var(--g-edge);
        transform: scale(0);
        transition: transform 0.2s ease-in;
      }
      .radio[aria-checked="true"] .key {
        background-color: var(--g-a);
        box-shadow:
          0 3px 0 var(--g-edge),
          inset 0 -3px 0 var(--g-a-edge);
      }
      .radio[aria-checked="true"] .pip {
        transform: scale(1);
        transition: transform 0.45s var(--g-pop);
      }
      .bad .key {
        border-color: var(--g-bad);
      }
      .text {
        display: grid;
        gap: 1px;
        min-width: 0;
        padding-top: 1px;
      }
      .name {
        font-family: var(--g-round);
        font-size: 15px;
        font-weight: 700;
        line-height: 1.45;
      }
      .radio[aria-checked="true"] .name {
        font-weight: 900;
      }
      .sub {
        font-size: 13px;
        line-height: 1.4;
        color: var(--g-ink2);
      }
      .off .radio {
        cursor: not-allowed;
        opacity: 0.55;
      }
      .off .key {
        background-color: var(--g-well);
        border-color: var(--g-line);
        box-shadow: none;
        transform: translateY(3px);
      }
      .off .radio[aria-checked="true"] .key {
        background-color: var(--g-ink3);
        box-shadow: none;
      }
      @media (forced-colors: active) {
        .radio[aria-checked="true"] .pip {
          background-color: CanvasText;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const first = useRef<HTMLButtonElement>(null);
    // The page owns the starting choice: a new `selected` moves it.
    const [selected, setSelected] = useOwnedState(givenText(props.selected));
    const [touched, setTouched] = useState(false);

    const options: readonly Radio[] = props.options ?? [];
    const chosen = indexOfId(options, selected);
    const label = givenText(props.label);
    const hint = givenText(props.hint);
    const { disabled, error } = useFieldCheck({
      value: chosen >= 0 ? (options[chosen]?.id ?? null) : null,
      anchor: first,
      given: props.error,
      missing: props.required && chosen < 0,
      shown: touched,
      required: t("required"),
      disabled: props.disabled,
    });
    const stop = tabStop(chosen, options.length);
    const choose = (index: number) => {
      const option = options[index];
      if (disabled || option === undefined || index === chosen) return;
      setSelected(option.id);
      setTouched(true);
      emit("change", { selected: option.id });
    };

    return (
      <div
        class={rootClass(props.theme, "root", disabled && "off", error !== undefined && "bad")}
        ref={root}
      >
        {label === undefined ? null : (
          <span class={props.hideLabel ? "cb-sr" : "title"} id="label" part={part("label")}>
            {label}
          </span>
        )}
        <div
          class={cx("group", props.layout === "row" && "row")}
          role="radiogroup"
          aria-labelledby={label === undefined ? undefined : "label"}
          aria-describedby={describedBy(error, hint)}
          aria-required={props.required ? "true" : undefined}
          aria-invalid={error === undefined ? undefined : "true"}
          aria-disabled={disabled ? "true" : undefined}
          onKeyDown={(event) => {
            const next = rovingIndex(directedKey(event), stop, options.length);
            if (next === undefined) return;
            event.preventDefault();
            if (disabled) return;
            choose(next);
            focusNth(event.currentTarget as HTMLElement, "[role=radio]", next);
          }}
          onFocusOut={(event) => {
            const to = event.relatedTarget as Node | null;
            if (to === null || !(event.currentTarget as HTMLElement).contains(to)) setTouched(true);
          }}
        >
          {options.map((option, at) => {
            const sub = givenText(option.hint);
            return (
              <button
                type="button"
                class="radio"
                part={part("option")}
                key={option.id}
                ref={at === 0 ? first : undefined}
                role="radio"
                aria-checked={at === chosen ? "true" : "false"}
                aria-disabled={disabled ? "true" : undefined}
                aria-labelledby={`r-${String(at)}`}
                aria-describedby={sub === undefined ? undefined : `h-${String(at)}`}
                tabIndex={at === stop ? 0 : -1}
                onClick={() => {
                  choose(at);
                }}
              >
                <span class="key" aria-hidden="true">
                  <span class="pip" />
                </span>
                <span class="text">
                  <span class="name" id={`r-${String(at)}`}>
                    {option.label}
                  </span>
                  {sub === undefined ? null : (
                    <span class="sub" id={`h-${String(at)}`}>
                      {sub}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <FieldMessage error={error} hint={hint} />
      </div>
    );
  },
});
