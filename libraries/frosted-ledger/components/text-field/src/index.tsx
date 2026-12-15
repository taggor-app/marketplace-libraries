/**
 * Text field (`fl-text-field`): one line of text, an email address or a few lines of free text.
 *
 * - a well carved into the glass, with an edge at 3:1, and a floating label that rises when the
 *   field has the focus or a value;
 * - focused, the well fills with clear glass and a cobalt hairline wipes in from the side the
 *   pointer came in (from the start with the keyboard);
 * - live validation: a green check draws itself as soon as the value is right; on blur a wrong
 *   value gets a small shake and a message, which then follows the typing;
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
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { AUTOCOMPLETE, clip, INPUT_MODE, isComplete, KINDS, lengthOf, problemOf } from "./validate";

export default defineTaggorComponent({
  name: "fl-text-field",
  tag: "fl-text-field",
  title: "Text field",
  description:
    "A form field with a floating label, a focus ring that grows from the pointer, live validation with a drawn check and a rolling character counter.",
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
  cssVars: { ...FL_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    rollStyles,
    css`
      .root {
        --x: 0%;
        --tone: var(--g-a-text);
        display: grid;
        gap: 6px;
        container-type: inline-size;
      }
      .root.bad {
        --tone: var(--g-bad);
      }
      .box {
        position: relative;
        height: 56px;
        border-radius: var(--g-r2);
        background-color: var(--g-well);
        -webkit-backdrop-filter: var(--g-frost);
        backdrop-filter: var(--g-frost);
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1px var(--g-edge);
        outline: 1px solid transparent;
        outline-offset: -1px;
        transition:
          background-color 0.2s linear,
          box-shadow 0.2s linear;
      }
      .box.area {
        height: calc(56px + (var(--rows) - 1) * 22px);
      }
      .box.area .input {
        padding-top: 25px;
        line-height: 22px;
        resize: none;
      }
      .root.off {
        opacity: 0.5;
      }
      .box:hover {
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1px var(--g-ink2);
      }
      /* Focused, the well fills with clear glass under the ring. */
      .box:focus-within {
        background-color: var(--g-pane-hi);
      }
      .root.bad .box {
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-bad);
      }
      .root.ok .box {
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1.5px var(--g-good);
      }
      /* The ring: a hairline in the tone and a soft halo, drawn from the pointer's side outward in
         a short wipe. */
      .ring {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        box-shadow:
          inset 0 0 0 1.5px var(--tone),
          0 0 0 4px color-mix(in oklab, var(--tone) 16%, transparent);
        clip-path: circle(0% at var(--x) 50%);
        opacity: 0;
        transition:
          clip-path 0.25s var(--g-out),
          opacity 0.2s linear;
        pointer-events: none;
      }
      .box:focus-within .ring {
        clip-path: circle(160% at var(--x) 50%);
        opacity: 1;
        transition:
          clip-path 0.4s var(--g-out),
          opacity 0.1s linear;
      }
      .input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 23px 0 7px;
        padding-inline: 16px 46px;
        font: inherit;
        font-size: 16px;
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
      .label {
        position: absolute;
        inset-inline: 16px 46px;
        top: 17px;
        overflow: hidden;
        font-size: 16px;
        line-height: 22px;
        white-space: nowrap;
        text-overflow: ellipsis;
        color: var(--g-ink2);
        pointer-events: none;
        transform-origin: 0 0;
        transition:
          transform 0.5s var(--g-spring),
          color 0.2s linear;
      }
      .box:focus-within .label,
      .root.filled .label {
        transform: translateY(-9px) scale(0.78);
      }
      .box:focus-within .label {
        color: var(--tone);
      }
      .root.bad .label {
        color: var(--g-bad);
      }
      .star {
        margin-inline-start: 3px;
        color: var(--g-a-text);
      }
      .mark {
        position: absolute;
        inset-inline-end: 14px;
        top: 17px;
        width: 22px;
        height: 22px;
        opacity: 0;
        transform: scale(0.4) rotate(-30deg);
        transition:
          opacity 0.2s linear,
          transform 0.55s var(--g-spring);
        pointer-events: none;
      }
      .mark circle {
        fill: color-mix(in oklab, var(--g-good) 14%, transparent);
      }
      .mark path {
        fill: none;
        stroke: var(--g-good);
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-dasharray: 14;
        stroke-dashoffset: 14;
        transition: stroke-dashoffset 0.15s linear;
      }
      .root.ok .mark {
        opacity: 1;
        transform: scale(1) rotate(0deg);
      }
      .root.ok .mark path {
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.4s 0.12s var(--g-out);
      }
      .box.shake-a {
        animation: shake-a 0.42s var(--g-out);
      }
      .box.shake-b {
        animation: shake-b 0.42s var(--g-out);
      }
      /* Two names for one move: a second wrong blur swaps the name, which restarts the
         animation. */
      @keyframes shake-a {
        0%,
        100% {
          transform: translateX(0);
        }
        18% {
          transform: translateX(-4px);
        }
        40% {
          transform: translateX(3px);
        }
        62% {
          transform: translateX(-2px);
        }
        82% {
          transform: translateX(1px);
        }
      }
      @keyframes shake-b {
        0%,
        100% {
          transform: translateX(0);
        }
        18% {
          transform: translateX(-4px);
        }
        40% {
          transform: translateX(3px);
        }
        62% {
          transform: translateX(-2px);
        }
        82% {
          transform: translateX(1px);
        }
      }
      .foot {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
        min-height: 19px;
        padding: 0 4px;
        font-size: 13px;
        line-height: 19px;
      }
      .msg {
        margin: 0;
        color: var(--g-ink2);
      }
      .msg.err {
        color: var(--g-bad);
        animation: in 0.45s var(--g-spring);
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(-5px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      .count {
        display: inline-flex;
        align-items: center;
        height: 19px;
        line-height: 1;
        flex: none;
        margin-inline-start: auto;
        font-size: 13px;
        font-weight: 550;
        letter-spacing: 0;
        color: var(--g-ink3);
        transition: color 0.2s linear;
      }
      .count.full {
        color: var(--g-a-text);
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
    const [origin, setOrigin] = useState(0);
    // How many times a blur found the value wrong: above 0 the message shows, its parity picks
    // the shake.
    const [refused, setRefused] = useState(0);
    const pointed = useRef(false);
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
      onFocus: () => {
        // A focus that no pointer brought (Tab) grows the ring from the start of the field.
        if (!pointed.current) setOrigin(0);
        pointed.current = false;
      },
      onInput: (event: InputEvent) => {
        const input = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;
        const next = clip(input.value, props.maxLength);
        if (next !== input.value) input.value = next;
        setValue(next);
        emit("input", {});
        tell(problemOf(next, props.kind, props.required) === "none");
      },
      onBlur: () => {
        pointed.current = false;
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
        style={{ "--x": `${String(origin)}%`, "--rows": props.rows }}
      >
        <div
          class={cx("box", area && "area", failing && (refused % 2 === 1 ? "shake-a" : "shake-b"))}
          part={part("box")}
          onPointerDown={(event) => {
            const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
            if (box.width === 0) return;
            pointed.current = true;
            setOrigin(Math.round(((event.clientX - box.left) / box.width) * 100));
          }}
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
          <label class="label" part={part("label")} for="input">
            {givenText(props.label)}
            {props.required ? (
              <span class="star" aria-hidden="true">
                *
              </span>
            ) : null}
          </label>
          <span class="ring" aria-hidden="true" />
          {props.hideCheck ? null : (
            <svg class="mark" viewBox="0 0 22 22" aria-hidden="true">
              <circle cx="11" cy="11" r="11" />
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
              <span class="fl-sr">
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
        <span class="fl-sr" role="status">
          {complete ? t("valid") : ""}
        </span>
      </div>
    );
  },
});
