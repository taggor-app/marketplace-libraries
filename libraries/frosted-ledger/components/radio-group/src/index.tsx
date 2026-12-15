/**
 * Radio group (`fl-radio-group`): one choice from a short list, as plain radios.
 *
 * - each radio is a small round well carved into the glass, with an edge at 3:1; choosing one
 *   drops a lit cobalt bead into it while the previous bead lifts out;
 * - the WAI-ARIA radio group: one tab stop (the chosen radio, or the first), the arrow keys move
 *   the choice and wrap around, Home and End go to the ends, Space chooses the focused radio;
 * - `layout` lays the radios out in a column (`stack`) or along a line that wraps (`row`);
 * - a form field: inside a `<form>` it submits the chosen option's `id` under the element's `name`,
 *   and with `required` a group with no choice holds its form back;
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
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { indexOfId, tabStop } from "./radios";
import type { Radio } from "./radios";

const LAYOUTS = ["stack", "row"] as const;

export default defineTaggorComponent({
  name: "fl-radio-group",
  tag: "fl-radio-group",
  title: "Radio group",
  description:
    "One choice from a short list, as plain radios: a lit cobalt bead drops into the chosen well while the arrow keys move the choice.",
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
  cssVars: { ...FL_CSS_VARS },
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
      .label {
        margin: 0;
        font-size: 14px;
        font-weight: 650;
        letter-spacing: -0.005em;
      }
      .list {
        display: grid;
        gap: 4px;
      }
      .list.row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 22px;
      }
      .radio {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        min-height: 36px;
        padding: 6px 0;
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
      .radio[aria-disabled="true"] {
        cursor: not-allowed;
      }
      .off {
        opacity: 0.55;
      }
      /* The well: round, carved into the glass, with the control's edge. */
      .well {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        width: 22px;
        height: 22px;
        margin-top: 1px;
        border-radius: 50%;
        background-color: var(--g-well);
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-edge);
        outline: 1px solid transparent;
        outline-offset: -1px;
        transition: box-shadow 0.2s var(--g-out);
      }
      .radio:hover:not([aria-disabled="true"]) .well {
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-a);
      }
      .radio:focus-visible .well {
        outline: 2px solid var(--g-a-text);
        outline-offset: 3px;
      }
      .radio[aria-checked="true"] .well {
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-a);
      }
      .bad .well {
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-bad);
      }
      /* The bead drops in from above and lands; leaving, it lifts out and fades. */
      .bead {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: var(--g-a);
        box-shadow:
          inset 0 1px 0 rgb(255 255 255 / 0.4),
          0 1px 3px var(--g-a-glow);
        opacity: 0;
        transform: translateY(-5px) scale(0.4);
        transition:
          opacity 0.15s linear,
          transform 0.2s var(--g-out);
      }
      .radio[aria-checked="true"] .bead {
        opacity: 1;
        transform: none;
        transition:
          opacity 0.12s linear,
          transform 0.32s var(--g-spring);
      }
      .text {
        display: grid;
        gap: 1px;
        min-width: 0;
      }
      .name {
        font-size: 15px;
        font-weight: 550;
        line-height: 1.45;
      }
      .radio[aria-checked="true"] .name {
        color: var(--g-ink);
      }
      .sub {
        font-size: 13px;
        line-height: 1.4;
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

    const chosen = indexOfId(options, selected);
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
          <span class={props.hideLabel ? "fl-sr" : "label"} id="label" part={part("label")}>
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
            if (disabled) {
              focusNth(event.currentTarget as HTMLElement, "[role=radio]", next);
              return;
            }
            choose(next);
            focusNth(event.currentTarget as HTMLElement, "[role=radio]", next);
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
                data-at={String(at)}
                aria-checked={at === chosen ? "true" : "false"}
                aria-describedby={sub === undefined ? undefined : `h-${String(at)}`}
                aria-disabled={disabled ? "true" : undefined}
                tabIndex={at === stop ? 0 : -1}
                onClick={() => {
                  choose(at);
                }}
              >
                <span class="well" aria-hidden="true">
                  <span class="bead" />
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
