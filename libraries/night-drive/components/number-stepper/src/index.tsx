/**
 * Number stepper (`nd-number-stepper`): minus, a number, plus.
 *
 * - digits that roll to the new value;
 * - raised round buttons that press with the spring and repeat while held, faster and faster;
 * - a rubber-band nudge of the whole pill, toward the side that was pushed, when a limit is hit;
 * - `role="spinbutton"` on the number (arrows, Page Up and Down, Home and End), with the two
 *   buttons out of the tab order but still there for pointers and screen readers;
 * - on first sight the number rolls from the lowest value to its own;
 * - a form field: inside a `<form>` it submits its number under the element's `name`;
 * - `compact` keeps only the pill, smaller, for a row of a list (a cart line).
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { formatFixed, UNIT_PROP, withUnit } from "../../../shared/format";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { stepDecimals, snap } from "../../../shared/numbers";
import { Roll, rollStyles } from "../../../shared/roll";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { keySteps, moveBy, repeatDelay } from "./stepper";

export default defineTaggorComponent({
  name: "nd-number-stepper",
  tag: "nd-number-stepper",
  title: "Number stepper",
  description:
    "Minus, a number, plus: the digits roll, a held button repeats and a limit answers with a rubber-band nudge.",
  props: {
    value: prop.number({
      min: -1000000,
      max: 1000000,
      default: 1,
      description: "The starting value.",
    }),
    min: prop.number({
      min: -1000000,
      max: 1000000,
      default: 1,
      description: "The lowest value.",
    }),
    max: prop.number({
      min: -1000000,
      max: 1000000,
      default: 10,
      description: "The highest value.",
    }),
    step: prop.number({
      min: 0.001,
      max: 1000000,
      default: 1,
      description: "How much one press changes the value.",
    }),
    label: prop.string({ maxLength: 40, description: "What the number is." }),
    unit: UNIT_PROP,
    compact: prop.boolean({
      description: "Shows only the pill, smaller; the label is still read by screen readers.",
    }),
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor changed the number.",
      detail: {
        type: "object",
        fields: { value: { type: "number", min: -1000000, max: 1000000 } },
        required: ["value"],
      },
      composed: false,
    },
  },
  parts: {
    label: { description: "The label." },
    pill: { description: "The pill with the two buttons and the number." },
    value: { description: "The number." },
    button: { description: "The minus and plus buttons." },
  },
  cssVars: { ...ND_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    rollStyles,
    css`
      .root {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
      }
      .root.compact {
        display: inline-flex;
      }
      .compact .pill {
        height: 36px;
        padding: 3px;
      }
      .compact .btn {
        width: 30px;
        height: 30px;
      }
      .compact .value {
        min-width: 44px;
        padding: 0 4px;
        font-size: 16px;
      }
      .label {
        min-width: 0;
        font-size: 15px;
        font-weight: 600;
        letter-spacing: -0.005em;
        transition: opacity 0.5s var(--g-out);
      }
      .nd-wait .label {
        opacity: 0;
      }
      .pill {
        --dir: 1;
        flex: none;
        display: inline-flex;
        align-items: center;
        height: 46px;
        padding: 4px;
        border-radius: 999px;
        background-color: var(--g-fill2);
        box-shadow: inset 0 0 0 1px var(--g-line);
        transition:
          opacity 0.5s var(--g-out),
          transform 0.7s var(--g-spring);
      }
      .nd-wait .pill {
        opacity: 0;
        transform: translateY(12px);
      }
      .pill.down {
        --dir: -1;
      }
      .pill.nudge-a {
        animation: nudge-a 0.5s var(--g-out);
      }
      .pill.nudge-b {
        animation: nudge-b 0.5s var(--g-out);
      }
      /* Two names for one move: a second push on the same limit swaps the name, which restarts it. */
      @keyframes nudge-a {
        0%,
        100% {
          transform: translateX(0);
        }
        28% {
          transform: translateX(calc(var(--dir) * var(--nd-dir) * 6px));
        }
        62% {
          transform: translateX(calc(var(--dir) * var(--nd-dir) * -3px));
        }
      }
      @keyframes nudge-b {
        0%,
        100% {
          transform: translateX(0);
        }
        28% {
          transform: translateX(calc(var(--dir) * var(--nd-dir) * 6px));
        }
        62% {
          transform: translateX(calc(var(--dir) * var(--nd-dir) * -3px));
        }
      }
      .btn {
        flex: none;
        display: grid;
        place-items: center;
        width: 38px;
        height: 38px;
        padding: 0;
        color: var(--g-ink);
        background-color: var(--g-raise);
        border: 0;
        border-radius: 50%;
        box-shadow:
          var(--g-shadow),
          inset 0 0 0 0.5px var(--g-line);
        cursor: pointer;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        transition:
          transform 0.4s var(--g-spring),
          color 0.2s linear,
          opacity 0.2s linear;
      }
      .btn:hover {
        color: var(--g-a-text);
      }
      .btn:active {
        transform: scale(0.86);
        transition-duration: 0.1s;
      }
      .btn[aria-disabled="true"] {
        opacity: 0.45;
        color: var(--g-ink);
        cursor: default;
      }
      .btn svg {
        width: 14px;
        height: 14px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
      }
      .value {
        display: flex;
        align-items: baseline;
        justify-content: center;
        gap: 3px;
        min-width: 62px;
        padding: 0 8px;
        font-size: 20px;
        line-height: 1;
        border-radius: 999px;
        cursor: default;
      }
      /* The ring goes around the whole pill: around the number alone it would cut through the buttons. */
      .value:focus-visible {
        outline: none;
      }
      .pill:has(.value:focus-visible) {
        outline: 2px solid var(--g-a-text);
        outline-offset: 3px;
      }
      .unit {
        --g-unit: 13px;
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const { min, max, step } = props;
    const start = snap(props.value, min, max, step);
    const [value, setValue] = useState(start);
    // How many times a limit was hit and on which side: the parity picks the nudge's name.
    const [nudge, setNudge] = useState({ times: 0, up: true });
    // The value as the repeat timer sees it: a timer outlives the render that started it.
    const live = useRef(start);
    const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const pressed = useRef(false);
    // The page owns the starting value: a new `value`, range or step resets the number.
    useEffect(() => {
      live.current = start;
      setValue(start);
    }, [start]);
    const release = () => {
      clearTimeout(hold.current);
      hold.current = undefined;
    };
    useEffect(() => release, []);

    /** Moves the value by some steps; answers false when a limit stopped it. */
    const move = (steps: number): boolean => {
      if (disabled) return false;
      const target = Number.isFinite(steps) ? undefined : steps > 0 ? max : min;
      const moved =
        target === undefined
          ? moveBy(live.current, steps, min, max, step)
          : {
              value: snap(target, min, max, step),
              hit: snap(target, min, max, step) === live.current,
            };
      if (moved.hit) {
        setNudge((current) => ({ times: current.times + 1, up: steps > 0 }));
        return false;
      }
      live.current = moved.value;
      setValue(moved.value);
      emit("change", { value: moved.value });
      return true;
    };
    /** A press that keeps going while the button is held, until a limit. */
    const repeat = (steps: number, repeats: number) => {
      hold.current = setTimeout(() => {
        if (move(steps)) repeat(steps, repeats + 1);
      }, repeatDelay(repeats));
    };

    const decimals = stepDecimals(step, min);
    const number = (shown: number) => formatFixed(locale, shown, decimals);
    const label = givenText(props.label) ?? "";
    const field = useFormField({ value: String(value) });
    const disabled = props.disabled || field.disabled;
    const unit = props.unit?.trim() ?? "";
    const atMin = value <= snap(min, min, max, step);
    const atMax = value >= snap(max, min, max, step);
    const button = (steps: number, name: string, edge: boolean, path: string) => (
      <button
        type="button"
        class="btn"
        part={part("button")}
        tabIndex={-1}
        aria-label={`${name} ${label}`.trim()}
        // Not `disabled`: a disabled button under the pointer would swallow the limit's nudge.
        aria-disabled={edge ? "true" : undefined}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          pressed.current = true;
          release();
          if (move(steps)) repeat(steps, 0);
        }}
        onPointerUp={release}
        onPointerLeave={() => {
          // No click follows a press that left the button: forget it, or the next click is skipped.
          pressed.current = false;
          release();
        }}
        onPointerCancel={() => {
          pressed.current = false;
          release();
        }}
        onClick={() => {
          // A pointer press already moved on pointerdown; a click with no press before it comes
          // from the keyboard or from assistive technology.
          if (!pressed.current) move(steps);
          pressed.current = false;
        }}
      >
        <svg viewBox="0 0 14 14" aria-hidden="true">
          <path d={path} />
        </svg>
      </button>
    );
    const pill = [
      "pill",
      nudge.up ? "" : "down",
      nudge.times === 0 ? "" : nudge.times % 2 === 1 ? "nudge-a" : "nudge-b",
    ].filter((name) => name !== "");

    return (
      <div
        class={rootClass(
          props.theme,
          seen,
          "root",
          props.compact && "compact",
          disabled && "nd-off",
        )}
        ref={root}
      >
        <span class={cx("label", props.compact && "nd-sr")} part={part("label")} id="label">
          {label}
        </span>
        <div class={pill.join(" ")} part={part("pill")}>
          {button(-1, t("decrease"), atMin, "M2.5 7h9")}
          <div
            class="value nd-num"
            part={part("value")}
            role="spinbutton"
            tabIndex={0}
            aria-disabled={disabled ? "true" : undefined}
            aria-labelledby="label"
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-valuetext={withUnit(number(value), unit)}
            onKeyDown={(event) => {
              const steps = keySteps(event.key);
              if (steps === undefined) return;
              event.preventDefault();
              move(steps);
            }}
          >
            <Roll text={number(seen ? value : snap(min, min, max, step))} />
            {unit === "" ? null : (
              <span class="nd-unit unit" aria-hidden="true">
                {unit}
              </span>
            )}
          </div>
          {button(1, t("increase"), atMax, "M2.5 7h9M7 2.5v9")}
        </div>
      </div>
    );
  },
});
