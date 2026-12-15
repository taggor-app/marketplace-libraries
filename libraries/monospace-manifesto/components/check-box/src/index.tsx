/**
 * Check box (`mm-check-box`): one box to tick, for a consent or a single option.
 *
 * - the box is three characters of the heaviest cut: `[ ]`, `[x]` when ticked (a faint tint
 *   confirms it for a moment) and `[!]` while it shows a problem (a required box left unticked, or the
 *   page's `error`); the characters are hidden from screen readers, the role and `aria-checked`
 *   carry the state;
 * - a real `role="checkbox"` button: the box and its label are one target, Space ticks it;
 * - a form field: inside a `<form>` it submits `value` (`on` by default) under the element's
 *   `name` while ticked, and with `required` an unticked box holds the form back;
 * - the `label` slot takes rich content (a sentence with a link to the terms) in place of the
 *   `label` text.
 */
import { defineTaggorComponent, prop, useSlot } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { describedBy, DISABLED_PROP, useFieldCheck } from "../../../shared/fields";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "mm-check-box",
  tag: "mm-check-box",
  title: "Check box",
  description:
    "One box to tick, for a consent or a single option: [ ] turns to [x] with a faint tint, and a required box holds its form back with [!] and a message.",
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
  cssVars: { ...MM_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .row {
        display: flex;
        align-items: flex-start;
        gap: 1ch;
      }
      .main {
        flex: none;
        display: grid;
        place-items: center;
        min-width: 44px;
        height: 44px;
        margin: -12px -6px;
        padding: 0;
        font: inherit;
        color: inherit;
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
      /* The box is three characters: [ ], [x] when ticked, [!] while it shows a problem. */
      .box {
        display: block;
        padding: 0 2px;
        font-size: 15px;
        font-weight: 800;
        line-height: 20px;
        white-space: pre;
        border-radius: var(--g-r3);
      }
      .main:hover:not([disabled]) .box {
        background-color: var(--g-fill2);
      }
      .on .box {
        animation: tick 0.16s steps(2, jump-end);
      }
      /* The new mark confirms itself with a faint tint behind it, gone within a few frames. */
      @keyframes tick {
        from {
          background-color: var(--g-line);
        }
      }
      .main:focus-visible .box {
        outline: 2px dashed var(--g-ink);
        outline-offset: 2px;
      }
      .text {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .label {
        font-size: 14.5px;
        font-weight: 700;
        line-height: 20px;
        cursor: pointer;
      }
      .off .label {
        cursor: not-allowed;
      }
      .hint,
      .err {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.45;
        color: var(--g-ink2);
      }
      .err {
        font-weight: 700;
        color: var(--g-ink);
        animation: type var(--g-type);
      }
      .err::before {
        content: "!" / "";
        display: inline-block;
        margin-inline-end: 1ch;
        padding: 0 0.5ch;
        font-weight: 800;
        color: var(--g-on-a);
        background-color: var(--g-ink);
        border-radius: var(--g-r3);
      }
      @keyframes type {
        from {
          clip-path: inset(0 100% 0 0);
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
      <div class={rootClass(props.theme, disabled && "mm-off off")} ref={root}>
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
            <span class="box" part={part("box")} aria-hidden="true">
              {error !== undefined ? "[!]" : checked ? "[x]" : "[ ]"}
            </span>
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
