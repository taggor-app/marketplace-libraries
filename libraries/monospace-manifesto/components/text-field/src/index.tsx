/**
 * Text field (`mm-text-field`): one line of text (free text, an email address, a phone number, a
 * web address, a number or a password) or a few lines of free text.
 *
 * - a label that reads like a comment (`// Name`) above a line with a `>` prompt and a block
 *   caret, the value in the heaviest cut;
 * - live validation said in shapes and words: `[ok]` types itself in as soon as the value is
 *   right; on blur a wrong value breaks the border into dashes, marks it `[!]`, nudges it a
 *   character each way and shows the message, which then follows the typing;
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
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { AUTOCOMPLETE, clip, INPUT_MODE, isComplete, KINDS, lengthOf, problemOf } from "./validate";

export default defineTaggorComponent({
  name: "mm-text-field",
  tag: "mm-text-field",
  title: "Text field",
  description:
    "A form field set like a prompt: a comment label, a > and a block caret; validation answers in shapes and words, [ok] or a dashed border with [!], and an optional character counter.",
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
      description: "Hides the [ok] mark shown when the value is right; the field still validates.",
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
  cssVars: { ...MM_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    rollStyles,
    css`
      .root {
        display: grid;
        gap: 6px;
      }
      .root.off {
        opacity: 0.5;
      }
      /* The label reads like a comment above the line it is about. */
      .label {
        overflow: hidden;
        font-size: 12.5px;
        line-height: 18px;
        white-space: nowrap;
        text-overflow: ellipsis;
        color: var(--g-ink2);
      }
      .label::before {
        content: "// " / "";
        color: var(--g-ink3);
      }
      .star {
        margin-inline-start: 1ch;
        font-weight: 800;
        color: var(--g-ink);
      }
      .box {
        position: relative;
        height: 46px;
        border: var(--g-bw) solid var(--g-line);
        border-radius: var(--g-r);
        transition: border-color var(--g-snap);
      }
      .box.area {
        height: calc(46px + (var(--rows) - 1) * 22px);
      }
      /* The prompt: a > at the start of the line, dim until the field has the focus. */
      .box::before {
        content: ">" / "";
        position: absolute;
        inset-inline-start: 1.2ch;
        top: 12px;
        line-height: 19px;
        font-weight: 800;
        color: var(--g-ink3);
        pointer-events: none;
      }
      .box:hover {
        border-color: var(--g-ink2);
      }
      .box:focus-within {
        border-color: var(--g-ink);
        box-shadow: inset 0 0 0 1px var(--g-ink);
      }
      .box:focus-within::before {
        color: var(--g-ink);
      }
      .root.bad .box {
        border-style: dashed;
        border-color: var(--g-ink);
      }
      .input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        padding-inline: 3.2ch 5.5ch;
        font: inherit;
        font-size: 15px;
        font-weight: 700;
        color: var(--g-ink);
        caret-color: var(--g-ink);
        caret-shape: block;
        background-color: transparent;
        border: 0;
        border-radius: inherit;
        outline: none;
        text-overflow: ellipsis;
      }
      .box.area .input {
        padding-block: 11px;
        line-height: 22px;
        resize: none;
      }
      .input:focus-visible {
        outline: none;
      }
      .input::placeholder {
        font-weight: 400;
        color: var(--g-ink3);
      }
      /* The marks at the end of the line: [ok] once the value is right, [!] when it is wrong. */
      .mark,
      .box::after {
        position: absolute;
        inset-inline-end: 1ch;
        top: 12px;
        line-height: 19px;
        font-size: 12px;
        font-weight: 800;
        pointer-events: none;
      }
      .mark {
        visibility: hidden;
      }
      .mark::before {
        content: "[ok]" / "";
      }
      .root.ok .mark {
        visibility: visible;
        animation: type var(--g-type);
      }
      .root.bad .box::after {
        content: "[!]" / "";
      }
      @keyframes type {
        from {
          clip-path: inset(0 100% 0 0);
        }
      }
      .box.shake-a {
        animation: shake-a 0.2s steps(2, jump-start);
      }
      .box.shake-b {
        animation: shake-b 0.2s steps(2, jump-start);
      }
      /* Two names for one move: a second wrong blur swaps the name, which restarts it. */
      @keyframes shake-a {
        25% {
          translate: 1ch 0;
        }
        50% {
          translate: -1ch 0;
        }
        75% {
          translate: 0.5ch 0;
        }
      }
      @keyframes shake-b {
        25% {
          translate: 1ch 0;
        }
        50% {
          translate: -1ch 0;
        }
        75% {
          translate: 0.5ch 0;
        }
      }
      .foot {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 2ch;
        min-height: 19px;
        font-size: 12.5px;
        line-height: 19px;
      }
      .msg {
        margin: 0;
        color: var(--g-ink2);
      }
      /* A problem: the line turns to full ink behind an inverted ! block. */
      .msg.err {
        color: var(--g-ink);
        font-weight: 700;
        animation: type var(--g-type);
      }
      .msg.err::before {
        content: "!" / "";
        display: inline-block;
        margin-inline-end: 1ch;
        padding: 0 0.5ch;
        font-weight: 800;
        color: var(--g-on-a);
        background-color: var(--g-ink);
        border-radius: var(--g-r3);
      }
      .count {
        display: inline-flex;
        align-items: center;
        height: 19px;
        line-height: 1;
        flex: none;
        margin-inline-start: auto;
        font-size: 12px;
        color: var(--g-ink3);
      }
      .count.full {
        font-weight: 800;
        color: var(--g-ink);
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
          {props.hideCheck ? null : <span class="mark" aria-hidden="true" />}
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
              <span class="mm-sr">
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
        <span class="mm-sr" role="status">
          {complete ? t("valid") : ""}
        </span>
      </div>
    );
  },
});
