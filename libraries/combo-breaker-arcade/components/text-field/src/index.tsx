/**
 * Text field (`cb-text-field`): one line of text (free text, an email or web address, a phone
 * number, a number or a password) or a few lines of free text.
 *
 * - a bold label over an inset slot with a thick outline; the focus lights the outline in the
 *   accent and the slot rises out of its well;
 * - live validation: a lime disc with a check pops in as soon as the value is right; on blur a
 *   wrong value gets a short shake and a message, which then follows the typing;
 * - an optional character counter that rolls;
 * - a form field: inside a `<form>` it submits its text under the element's `name`, refuses the
 *   submission while the text is wrong, and Enter submits the form;
 * - `error` shows a problem the page found (a refused code); the `input` event tells the page
 *   the text changed, so it can take that error away;
 * - privacy: the events carry only whether the text is valid, never the text.
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { textsProp, useTexts } from "../../../shared/wording";
import { Roll, rollStyles } from "../../../shared/roll";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP, HINT_PROP } from "../../../shared/fields";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { AUTOCOMPLETE, clip, INPUT_MODE, isComplete, KINDS, lengthOf, problemOf } from "./validate";

export default defineTaggorComponent({
  name: "cb-text-field",
  tag: "cb-text-field",
  title: "Text field",
  description:
    "A form field with a bold label over an inset slot: the outline lights up on focus, a lime check pops in when the value is right, a wrong value shakes, and a counter rolls.",
  props: {
    label: prop.string({ maxLength: 80, description: "The field's label." }),
    kind: prop.enum({
      values: [...KINDS],
      default: "text",
      description:
        "What the field takes: free text, an email address, a phone number, a web address, a number or a password. All but text and password are checked.",
    }),
    value: prop.string({ maxLength: 2000, description: "The text the field starts with." }),
    rows: prop.number({
      integer: true,
      min: 1,
      max: 12,
      default: 1,
      description: "Lines of text the field shows; more than one makes it a text area.",
    }),
    required: prop.boolean({ description: "An empty field is an error." }),
    maxLength: prop.number({
      integer: true,
      min: 1,
      max: 2000,
      description: "The most characters the field takes.",
    }),
    counter: prop.boolean({
      description: "Shows how many characters are typed (out of maxLength, when set).",
    }),
    autocomplete: prop.string({
      maxLength: 60,
      description:
        "What the browser may fill the field with, as the autocomplete attribute of an input (name, given-name, organization, new-password, off); by default, what fits the kind.",
    }),
    hint: HINT_PROP,
    error: prop.string({
      maxLength: 160,
      description:
        "An error the page found (a refused code, a server answer); remove it when the input event says the text changed.",
    }),
    hideCheck: prop.boolean({
      description: "Keeps the field without the check that draws itself when the value is right.",
    }),
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description:
        "The validity of the typed value changed. Carries only the validity, never the value.",
      detail: { type: "object", fields: { valid: { type: "boolean" } }, required: ["valid"] },
      composed: false,
    },
    input: {
      description:
        "The visitor changed the text. Carries nothing: the text never leaves in an event.",
      detail: { type: "object", fields: {} },
      composed: false,
    },
  },
  parts: {
    box: { description: "The field's box." },
    input: { description: "The input." },
    label: { description: "The label." },
    message: { description: "The hint or the error under the field." },
  },
  cssVars: { ...CB_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    rollStyles,
    css`
      .root {
        display: grid;
        gap: 7px;
        container-type: inline-size;
      }
      .label {
        justify-self: start;
        font-family: var(--g-round);
        font-size: 14px;
        font-weight: 800;
        line-height: 20px;
        color: var(--g-ink);
        transition: color 0.15s linear;
      }
      .root.bad .label {
        color: var(--g-bad);
      }
      .star {
        margin-inline-start: 3px;
        color: var(--g-gum);
      }
      .box {
        position: relative;
        height: 52px;
        border: var(--g-bw) solid var(--g-edge);
        border-radius: var(--g-r2);
        background-color: var(--g-cap);
        box-shadow: inset 0 4px 0 var(--g-well);
        transition:
          border-color 0.15s linear,
          box-shadow 0.15s linear,
          opacity 0.3s var(--g-out),
          transform 0.6s var(--g-spring);
      }
      .box.area {
        height: calc(52px + (var(--rows) - 1) * 22px);
      }
      .box.area .input {
        padding-block: 13px;
        line-height: 22px;
        resize: none;
      }
      .root.off {
        opacity: 0.55;
      }
      .box:focus-within {
        border-color: var(--g-a);
        box-shadow:
          inset 0 1px 0 var(--g-well),
          0 0 0 4px var(--g-a-hover);
      }
      .root.bad .box {
        border-color: var(--g-bad);
        box-shadow:
          inset 0 4px 0 color-mix(in oklab, var(--g-bad) 16%, transparent),
          0 0 0 4px color-mix(in oklab, var(--g-bad) 20%, transparent);
      }
      .input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        padding-inline: 16px 50px;
        font: inherit;
        font-size: 16px;
        font-weight: 600;
        color: var(--g-ink);
        background-color: transparent;
        border: 0;
        border-radius: inherit;
        outline: none;
        text-overflow: ellipsis;
      }
      .input:focus-visible {
        outline: none;
      }
      .mark {
        position: absolute;
        inset-inline-end: 11px;
        top: 50%;
        width: 28px;
        height: 28px;
        margin-top: -14px;
        transform: scale(0) rotate(-45deg);
        transition: transform 0.5s var(--g-pop);
        pointer-events: none;
      }
      .box.area .mark {
        top: 26px;
      }
      .mark circle {
        fill: var(--g-lime);
        stroke: var(--g-edge);
        stroke-width: 2;
      }
      .mark path {
        fill: none;
        stroke: var(--g-on-play);
        stroke-width: 2.8;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-dasharray: 14;
        stroke-dashoffset: 14;
        transition: stroke-dashoffset 0.15s linear;
      }
      .root.ok .mark {
        transform: scale(1) rotate(0deg);
      }
      .root.ok .mark path {
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.35s 0.15s var(--g-out);
      }
      .box.shake-a {
        animation: shake-a 0.42s var(--g-out);
      }
      .box.shake-b {
        animation: shake-b 0.42s var(--g-out);
      }
      /* Two names for one move: a second wrong blur swaps the name, which restarts the animation. */
      @keyframes shake-a {
        0%,
        100% {
          transform: translateX(0);
        }
        18% {
          transform: translateX(-8px) rotate(-1deg);
        }
        40% {
          transform: translateX(7px) rotate(1deg);
        }
        62% {
          transform: translateX(-4px);
        }
        82% {
          transform: translateX(2px);
        }
      }
      @keyframes shake-b {
        0%,
        100% {
          transform: translateX(0);
        }
        18% {
          transform: translateX(-8px) rotate(-1deg);
        }
        40% {
          transform: translateX(7px) rotate(1deg);
        }
        62% {
          transform: translateX(-4px);
        }
        82% {
          transform: translateX(2px);
        }
      }
      .foot {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
        min-height: 19px;
        padding: 0 2px;
        font-size: 13px;
        line-height: 19px;
      }
      .msg {
        margin: 0;
        color: var(--g-ink2);
      }
      .msg.err {
        font-weight: 700;
        color: var(--g-bad);
        animation: in 0.4s var(--g-pop);
      }
      .msg.err::before {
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
          transform: translateY(-6px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      .count {
        display: inline-flex;
        align-items: center;
        height: 21px;
        flex: none;
        margin-inline-start: auto;
        padding: 0 8px;
        font-family: var(--g-round);
        font-size: 12.5px;
        font-weight: 800;
        line-height: 1;
        letter-spacing: 0;
        color: var(--g-ink2);
        border-radius: var(--g-pill);
        background-color: var(--g-well);
        transition:
          color 0.15s linear,
          background-color 0.15s linear;
      }
      .count.full {
        color: var(--g-on-play);
        background-color: var(--g-tang);
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    // The page owns the starting text: a new `value` replaces what is typed.
    const [value, setValue] = useOwnedState(props.value ?? "");
    const control = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
    // How many times a blur found the value wrong: above 0 the message shows, its parity picks the shake.
    const [refused, setRefused] = useState(0);
    const told = useRef<boolean | undefined>(undefined);

    const problem = problemOf(value, props.kind, props.required);
    const outside = givenText(props.error);
    const complete = isComplete(value, problem) && outside === undefined;
    const failing = outside !== undefined || (refused > 0 && problem !== "none");
    const count = lengthOf(value);
    const error =
      outside ??
      t(
        problem === "required"
          ? "errRequired"
          : problem === "url"
            ? "errUrl"
            : problem === "tel"
              ? "errTel"
              : problem === "number"
                ? "errNumber"
                : "errEmail",
      );
    const message = failing ? error : givenText(props.hint);
    const field = useFormField({
      value,
      error: problem === "none" ? outside : error,
      anchor: control,
    });
    const disabled = props.disabled || field.disabled;
    const area = props.rows > 1;
    /** Tells the page the validity once per change of it; the value itself never leaves. */
    const tell = (valid: boolean) => {
      if (told.current === valid) return;
      told.current = valid;
      emit("change", { valid });
    };
    const shared = {
      class: "input",
      part: part("input"),
      id: "input",
      ref: control,
      value,
      disabled,
      spellcheck: false,
      "aria-required": props.required ? "true" : undefined,
      "aria-invalid": failing ? "true" : undefined,
      "aria-describedby": message === undefined ? undefined : "msg",
      onInput: (event: InputEvent) => {
        const input = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;
        const next = clip(input.value, props.maxLength);
        if (next !== input.value) input.value = next;
        setValue(next);
        emit("input", {});
        tell(problemOf(next, props.kind, props.required) === "none");
      },
      onBlur: () => {
        if (problem !== "none") setRefused((times) => times + 1);
        tell(problem === "none");
      },
    } as const;

    return (
      <div
        class={rootClass(
          props.theme,
          "root",
          value !== "" && "filled",
          complete && "ok",
          failing && "bad",
          disabled && "off",
        )}
        ref={root}
        style={{ "--rows": props.rows }}
      >
        <label class="label" part={part("label")} for="input">
          {givenText(props.label)}
          {props.required ? (
            <span class="star" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
        <div
          class={cx("box", area && "area", failing && (refused % 2 === 1 ? "shake-a" : "shake-b"))}
          part={part("box")}
        >
          {area ? (
            <textarea {...shared} rows={props.rows} />
          ) : (
            <input
              {...shared}
              // A number is typed as text with a decimal keyboard: no spinner, no lost comma.
              type={props.kind === "number" ? "text" : props.kind}
              inputMode={INPUT_MODE[props.kind]}
              autocomplete={givenText(props.autocomplete) ?? AUTOCOMPLETE[props.kind]}
              onKeyDown={(event) => {
                if (event.key === "Enter") field.requestSubmit();
              }}
            />
          )}
          {props.hideCheck ? null : (
            <svg class="mark" viewBox="0 0 22 22" aria-hidden="true">
              <circle cx="11" cy="11" r="10" />
              <path d="M6.4 11.5l3 3 6.2-6.7" pathLength={14} />
            </svg>
          )}
        </div>
        <div class="foot">
          {message === undefined ? null : (
            <p class={failing ? "msg err" : "msg"} part={part("message")} id="msg">
              {message}
            </p>
          )}
          {props.counter ? (
            <span
              class={
                props.maxLength !== undefined && count >= props.maxLength ? "count full" : "count"
              }
            >
              <span class="cb-sr">
                {props.maxLength === undefined
                  ? String(count)
                  : t("counter", { n: count, max: props.maxLength })}
              </span>
              <Roll text={String(count)} />
              {props.maxLength === undefined ? null : (
                <span aria-hidden="true">/{String(props.maxLength)}</span>
              )}
            </span>
          ) : null}
        </div>
        <span class="cb-sr" role="status">
          {complete ? t("valid") : ""}
        </span>
      </div>
    );
  },
});
