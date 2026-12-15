/**
 * Radio group (`mm-radio-group`): one choice from a short list, as plain radios.
 *
 * - each radio is three characters of the heaviest cut, `( )`, and `(*)` once chosen (a faint
 *   tint confirms it for a moment); the characters are hidden from screen readers, the roles and
 *   `aria-checked` carry the state;
 * - the WAI-ARIA radio group: one tab stop (the chosen radio, or the first), the arrow keys move
 *   and choose, Home and End jump to the ends;
 * - a column (`stack`) or a line that wraps (`row`); an option may carry a hint under its label;
 * - a form field: it submits the chosen id under the element's `name`, and with `required` a
 *   group with no choice holds its form back; the problem shows as a dashed rule along the group
 *   and a line of text, never as color alone;
 * - `selected` from the page moves the choice; a choice by the visitor emits `change`.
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
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { indexOfValue, LAYOUTS, tabStop } from "./radios";
import type { Radio } from "./radios";

export default defineTaggorComponent({
  name: "mm-radio-group",
  tag: "mm-radio-group",
  title: "Radio group",
  description:
    "One choice from a short list, as plain radios: ( ) turns to (*) with a faint tint, the arrow keys move the choice and a required group holds its form back.",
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
  cssVars: { ...MM_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      .root {
        display: grid;
        gap: 8px;
      }
      .root.off {
        opacity: 0.5;
      }
      .list {
        display: grid;
        gap: 6px;
        padding-inline-start: 0;
        border-inline-start: var(--g-bw) dashed transparent;
        transition: padding var(--g-snap);
      }
      .list.row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 3ch;
      }
      /* A problem: a dashed rule runs down the start of the group. */
      .bad .list {
        padding-inline-start: 1.5ch;
        border-inline-start-color: var(--g-ink);
      }
      .radio {
        display: flex;
        align-items: flex-start;
        gap: 1ch;
        min-height: 28px;
        padding: 4px 0;
        font: inherit;
        color: inherit;
        text-align: start;
        background-color: transparent;
        border: 0;
        cursor: pointer;
      }
      .radio[aria-disabled="true"] {
        cursor: not-allowed;
      }
      .radio:focus-visible {
        outline: none;
      }
      .mark {
        flex: none;
        padding: 0 2px;
        font-size: 15px;
        font-weight: 800;
        line-height: 20px;
        white-space: pre;
        border-radius: var(--g-r3);
      }
      .radio:hover:not([aria-disabled="true"]) .mark {
        background-color: var(--g-fill2);
      }
      .radio:focus-visible .mark {
        outline: 2px dashed var(--g-ink);
        outline-offset: 2px;
      }
      .radio[aria-checked="true"] .mark {
        animation: tick 0.16s steps(2, jump-end);
      }
      /* The new mark confirms itself with a faint tint behind it, gone within a few frames. */
      @keyframes tick {
        from {
          background-color: var(--g-line);
        }
      }
      .text {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .name {
        font-size: 14.5px;
        font-weight: 700;
        line-height: 20px;
      }
      .radio[aria-checked="false"] .name {
        font-weight: 400;
      }
      .sub {
        font-size: 12.5px;
        line-height: 1.45;
        color: var(--g-ink2);
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const first = useRef<HTMLButtonElement>(null);
    const options: readonly Radio[] = props.options ?? [];
    // The page owns the starting choice: a new `selected` moves it.
    const [selected, setSelected] = useOwnedState(givenText(props.selected));
    // The group's own complaint shows once the visitor has been through it.
    const [touched, setTouched] = useState(false);

    const chosen = indexOfValue(options, selected);
    const stop = tabStop(chosen, options.length);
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
    const choose = (at: number) => {
      const option = options[at];
      if (disabled || option === undefined || at === chosen) return;
      setSelected(option.id);
      emit("change", { selected: option.id });
    };

    return (
      <div
        class={rootClass(props.theme, "root", disabled && "off", error !== undefined && "bad")}
        ref={root}
      >
        {label === undefined ? null : (
          <span class={props.hideLabel ? "mm-sr" : "mm-cap"} id="label" part={part("label")}>
            {label}
          </span>
        )}
        <div
          class={cx("list", props.layout === "row" && "row")}
          role="radiogroup"
          aria-labelledby={label === undefined ? undefined : "label"}
          aria-describedby={describedBy(error, hint)}
          aria-required={props.required ? "true" : undefined}
          aria-invalid={error === undefined ? undefined : "true"}
          aria-disabled={disabled ? "true" : undefined}
          onFocusOut={(event) => {
            const next = event.relatedTarget as Node | null;
            if (next === null || !(event.currentTarget as Node).contains(next)) setTouched(true);
          }}
          onKeyDown={(event) => {
            const from = (event.target as HTMLElement).dataset.at;
            const next = rovingIndex(
              directedKey(event),
              from === undefined ? stop : Number(from),
              options.length,
            );
            if (next === undefined) return;
            event.preventDefault();
            choose(next);
            focusNth(event.currentTarget as HTMLElement, "[role=radio]", next);
          }}
        >
          {options.map((option, at) => {
            const sub = givenText(option.hint);
            const on = at === chosen;
            return (
              <button
                type="button"
                class="radio"
                part={part("option")}
                key={option.id}
                ref={at === 0 ? first : undefined}
                role="radio"
                data-at={String(at)}
                aria-checked={on ? "true" : "false"}
                aria-describedby={sub === undefined ? undefined : `h-${String(at)}`}
                aria-disabled={disabled ? "true" : undefined}
                tabIndex={at === stop ? 0 : -1}
                onClick={() => {
                  choose(at);
                }}
              >
                <span class="mark" aria-hidden="true">
                  {on ? "(*)" : "( )"}
                </span>
                <span class="text">
                  <span class="name">{option.label}</span>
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
