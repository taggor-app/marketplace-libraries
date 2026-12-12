/**
 * Code field (`nd-code-field`): a short code in a row of boxes, for a verification, a sign-in or a
 * coupon.
 *
 * - one real `<input>` under the boxes: typing, deleting, pasting a whole code and the browser's
 *   one-time-code filling (from a text message) all work as in any field, and a screen reader
 *   meets a single labelled field; the boxes only draw it;
 * - each character springs into its box and the next box waits with a blinking caret; digits only
 *   (with the number pad on a phone) or letters and digits in capitals;
 * - the page checks the code: `change` says it is complete, the page sets `state` to busy (a
 *   spinner, and the code holds still) while its server answers, then to done (a check that draws
 *   itself) or gives `error`; both states are announced;
 * - a form field: inside a `<form>` it submits the code under the element's `name`, and with
 *   `required` a code left short holds the form back;
 * - privacy: `change` says only whether the code is complete, never the code.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import {
  describedBy,
  DISABLED_PROP,
  ERROR_PROP,
  FieldMessage,
  HINT_PROP,
  useFieldCheck,
} from "../../../shared/fields";
import { DrawnCheck, iconStyles, Spinner } from "../../../shared/icons";
import { useSeen } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { cleanCode, KINDS } from "./code";

/** Where the page's check of the code stands: not asked, on its way, or passed. */
const STATES = ["idle", "busy", "done"] as const;

export default defineTaggorComponent({
  name: "nd-code-field",
  tag: "nd-code-field",
  title: "Code field",
  description:
    "A short code in a row of boxes, for a verification or a coupon: each character springs into its box, a pasted or filled-in code lands at once, and the page's check shows as a spinner, then a check.",
  props: {
    label: prop.string({ maxLength: 80, description: "The field's label." }),
    length: prop.number({
      integer: true,
      min: 3,
      max: 12,
      default: 6,
      description: "How many characters the code has.",
    }),
    kind: prop.enum({
      values: [...KINDS],
      default: "number",
      description: "What the code is made of: digits only, or letters and digits.",
    }),
    value: prop.string({ maxLength: 12, description: "The code the field starts with." }),
    required: prop.boolean({ description: "A code left short is an error." }),
    state: prop.enum({
      values: [...STATES],
      default: "idle",
      description:
        "The page's check of the code: busy while its server answers (the code holds still), done once it passed (a check).",
    }),
    hint: HINT_PROP,
    error: ERROR_PROP,
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  methods: {
    clear: {
      description:
        "Empties the boxes and puts the focus back in them, for the visitor to type the code again (after the page's check refused it). Emits nothing.",
    },
  },
  events: {
    change: {
      description: "The code became complete, or stopped being so. Never carries the code.",
      detail: {
        type: "object",
        fields: { complete: { type: "boolean" } },
        required: ["complete"],
      },
    },
  },
  parts: {
    label: { description: "The label." },
    box: { description: "Each box." },
    message: { description: "The hint or the error under the boxes." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  formAssociated: true,
  delegatesFocus: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    iconStyles,
    css`
      .root {
        display: grid;
        gap: 8px;
        justify-items: start;
        container-type: inline-size;
      }
      .label {
        font-size: 14px;
        font-weight: 600;
      }
      /* The input lies over the boxes, invisible: it takes the typing, the boxes show it. */
      /* As wide as its boxes need, and no wider than the field: a long code's boxes grow narrower. */
      .row {
        --n: 6;
        position: relative;
        display: flex;
        gap: 8px;
        width: 100%;
        max-width: calc(var(--n) * 54px + 30px);
      }
      .input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        padding: 0;
        font-size: 16px;
        color: transparent;
        caret-color: transparent;
        background: transparent;
        border: 0;
        outline: none;
        opacity: 0;
        cursor: text;
      }
      .input:disabled {
        cursor: not-allowed;
      }
      .box {
        position: relative;
        display: grid;
        place-items: center;
        flex: 1 1 0;
        min-width: 0;
        max-width: 46px;
        aspect-ratio: 46 / 54;
        font-size: min(22px, 5cqi);
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        border-radius: var(--g-r3);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        transition:
          box-shadow 0.2s linear,
          background-color 0.3s linear,
          transform 0.5s var(--g-spring);
        transition-delay: 0s, calc(var(--nd-i, 0) * 40ms), 0s;
      }
      .box span {
        animation: pop 0.45s var(--g-spring);
      }
      @keyframes pop {
        from {
          opacity: 0;
          transform: translateY(8px) scale(0.6);
        }
      }
      /* The box that takes the next character, while the field has the focus. */
      .row.focus .box.next {
        background-color: transparent;
        box-shadow:
          inset 0 0 0 2px var(--g-a-text),
          0 0 0 4px var(--g-a-soft);
      }
      .row.focus .box.next::after {
        content: "";
        width: 2px;
        height: 24px;
        border-radius: 1px;
        background-color: var(--g-a-text);
        animation: blink 1.1s steps(1) infinite;
      }
      @keyframes blink {
        50% {
          opacity: 0;
        }
      }
      .row.full .box {
        background-color: var(--g-a-soft);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-a) 40%, transparent);
      }
      .row.bad .box {
        box-shadow: inset 0 0 0 1.5px var(--g-bad);
      }
      .row.bad {
        animation: shake 0.4s var(--g-out);
      }
      @keyframes shake {
        25% {
          transform: translateX(-5px);
        }
        75% {
          transform: translateX(5px);
        }
      }
      .row.off .box {
        opacity: 0.5;
      }
      /* The page's check, beside the boxes: a spinner while it runs, a check once it passed. */
      .mark {
        display: grid;
        place-items: center;
        align-self: center;
        width: 26px;
        height: 26px;
        margin-inline-start: 4px;
        font-size: 18px;
        color: var(--g-a-text);
        border-radius: 50%;
        animation: pop 0.5s var(--g-spring);
      }
      .mark.done {
        font-size: 16px;
        color: var(--g-on-a);
        background-color: var(--g-a);
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit, handle } = context;
    const root = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const seen = useSeen(root);
    const [code, setCode] = useState(() => cleanCode(props.value ?? "", props.kind, props.length));
    const [focused, setFocused] = useState(false);
    // The field's own complaint shows once the visitor has left it short.
    const [touched, setTouched] = useState(false);
    const complete = code.length === props.length;
    // The page's check: it holds the code still while busy, and shows only for a whole code.
    const busy = props.state === "busy";

    const label = givenText(props.label);
    const hint = givenText(props.hint);
    const { disabled, error } = useFieldCheck({
      value: code === "" ? null : code,
      anchor: input,
      given: props.error,
      missing: props.required && !complete,
      shown: touched,
      required: t("required"),
      disabled: props.disabled,
    });
    const passed = props.state === "done" && complete && error === undefined;

    const take = (raw: string) => {
      if (busy) return;
      const next = cleanCode(raw, props.kind, props.length);
      if (input.current !== null && input.current.value !== next) input.current.value = next;
      if (next === code) return;
      const was = complete;
      setCode(next);
      const now = next.length === props.length;
      if (now !== was) emit("change", { complete: now });
    };

    handle({
      clear: () => {
        setCode("");
        setTouched(false);
        const field = input.current;
        if (field === null) return;
        field.value = "";
        if (!field.disabled) field.focus();
      },
    });

    return (
      <div class={rootClass(props.theme, seen, "root", "nd-rise")} ref={root}>
        {label === undefined ? null : (
          <label class="label" part={part("label")} for="code">
            {label}
          </label>
        )}
        <div
          class={cx(
            "row",
            focused && "focus",
            complete && "full",
            error !== undefined && "bad",
            disabled && "off",
          )}
          style={{ "--n": String(props.length) }}
        >
          <input
            class="input"
            id="code"
            ref={input}
            value={code}
            disabled={disabled}
            required={props.required}
            inputMode={props.kind === "number" ? "numeric" : "text"}
            autocomplete="one-time-code"
            autoCapitalize={props.kind === "text" ? "characters" : "off"}
            spellcheck={false}
            readOnly={busy}
            aria-busy={busy ? "true" : undefined}
            aria-invalid={error === undefined ? undefined : "true"}
            aria-describedby={describedBy(error, hint)}
            onInput={(event) => {
              take(event.currentTarget.value);
            }}
            onFocus={() => {
              setFocused(true);
            }}
            onBlur={() => {
              setFocused(false);
              setTouched(true);
            }}
          />
          {Array.from({ length: props.length }, (_, at) => (
            <span
              class={cx(
                "box",
                at === Math.min(code.length, props.length - 1) && !complete && "next",
              )}
              part={part("box")}
              key={at}
              style={{ "--nd-i": String(at) }}
              aria-hidden="true"
            >
              {code[at] === undefined ? null : <span key={code[at]}>{code[at]}</span>}
            </span>
          ))}
          {busy || passed ? (
            <span class={cx("mark", passed && "done")} aria-hidden="true">
              {passed ? <DrawnCheck on /> : <Spinner />}
            </span>
          ) : null}
        </div>
        <span class="nd-sr" role="status">
          {busy ? t("checking") : passed ? t("passed") : ""}
        </span>
        <div part={part("message")}>
          <FieldMessage error={error} hint={hint} />
        </div>
      </div>
    );
  },
});
