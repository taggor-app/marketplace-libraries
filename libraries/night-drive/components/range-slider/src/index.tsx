/**
 * Range slider (`nd-range-slider`): one number picked on a scale.
 *
 * - a filled track with a raised thumb, and tick marks under it that light up as the value passes;
 * - a value bubble that pops up above the thumb while it is held or focused, and leans against the
 *   direction of the drag as if it trailed the thumb;
 * - a real `<input type="range">` laid over the track, so the pointer, the keyboard and screen
 *   readers get the native slider;
 * - on first sight the fill sweeps from the start of the scale to the value;
 * - a form field: inside a `<form>` it submits its number under the element's `name`;
 * - `bare` keeps only the track, for a parent that shows the value itself (a plan slider).
 */
import { defineTaggorComponent, prop, useFormField, useLocale } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css } from "../../../shared/css";
import { formatFixed, UNIT_PROP, withUnit } from "../../../shared/format";
import { useSeen, useTween } from "../../../shared/motion";
import { stepDecimals, shareOf, snap } from "../../../shared/numbers";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { isLit, leanOf, tickCount } from "./range";

/** How long the bubble stays tilted after the last move, in ms. */
const LEAN_MS = 160;

export default defineTaggorComponent({
  name: "nd-range-slider",
  tag: "nd-range-slider",
  title: "Range slider",
  description:
    "A slider for one number: ticks light up as the value passes and a value bubble pops above the thumb and leans with the drag.",
  props: {
    value: prop.number({
      min: -1000000,
      max: 1000000,
      default: 0,
      description: "The starting value.",
    }),
    min: prop.number({
      min: -1000000,
      max: 1000000,
      default: 0,
      description: "Start of the scale.",
    }),
    max: prop.number({
      min: -1000000,
      max: 1000000,
      default: 100,
      description: "End of the scale.",
    }),
    step: prop.number({
      min: 0.001,
      max: 1000000,
      default: 1,
      description: "Distance between two values.",
    }),
    unit: UNIT_PROP,
    label: prop.string({ maxLength: 40, description: "What the number is." }),
    valueText: prop.string({
      maxLength: 80,
      description: "What a screen reader reads as the value; by default the number and its unit.",
    }),
    bare: prop.boolean({
      description: "Shows only the track: no header and no value bubble.",
    }),
    disabled: DISABLED_PROP,
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor moved the slider.",
      detail: {
        type: "object",
        fields: { value: { type: "number", min: -1000000, max: 1000000 } },
        required: ["value"],
      },
      composed: false,
    },
  },
  parts: {
    track: { description: "The track with its fill." },
    thumb: { description: "The raised thumb." },
    bubble: { description: "The value bubble above the thumb." },
    value: { description: "The number in the header." },
  },
  cssVars: { ...ND_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        --p: 0;
        --lean: 0deg;
        --x: calc(12px + var(--p) * (100% - 24px));
        display: grid;
        gap: 0;
        padding: 6px 12px;
        container-type: inline-size;
      }
      .head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
      }
      .label {
        font-size: 15px;
        font-weight: 600;
        letter-spacing: -0.005em;
      }
      .now {
        display: inline-flex;
        align-items: baseline;
        gap: 2px;
        font-size: 20px;
        line-height: 1;
      }
      .unit {
        --g-unit: 13px;
      }
      /* The lane above the track is the bubble's: it pops up there without covering the label. */
      .body {
        position: relative;
        height: 40px;
        margin-top: 28px;
      }
      .input {
        position: absolute;
        inset: 0;
        z-index: 1;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        opacity: 0;
        cursor: grab;
        -webkit-appearance: none;
        appearance: none;
        background-color: transparent;
      }
      .input:active {
        cursor: grabbing;
      }
      /* The native thumb is invisible but sized like ours, so a grab lands where the eye expects. */
      .input::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 24px;
        height: 24px;
      }
      .input::-moz-range-thumb {
        width: 24px;
        height: 24px;
        border: 0;
      }
      .track {
        position: absolute;
        left: 0;
        right: 0;
        top: 11px;
        height: 6px;
        border-radius: 999px;
        background-color: var(--g-fill2);
        box-shadow: inset 0 0 0 1px var(--g-line);
      }
      .fill {
        position: absolute;
        inset-inline-start: 0;
        top: 0;
        bottom: 0;
        width: var(--x);
        border-radius: 999px;
        background-image: linear-gradient(
          90deg,
          color-mix(in oklab, var(--g-a) 45%, transparent),
          var(--g-a)
        );
        box-shadow: 0 4px 12px -4px var(--g-a-glow);
      }
      .fill:dir(rtl) {
        background-image: linear-gradient(
          270deg,
          color-mix(in oklab, var(--g-a) 45%, transparent),
          var(--g-a)
        );
      }
      .thumb {
        position: absolute;
        inset-inline-start: var(--x);
        top: 14px;
        width: 24px;
        height: 24px;
        margin: -12px 0 0 -12px;
        border-radius: 50%;
        background-color: var(--g-raise);
        box-shadow:
          inset 0 0 0 3px var(--g-a),
          0 1px 2px color-mix(in oklab, #000000 22%, transparent),
          0 5px 12px -3px color-mix(in oklab, #000000 36%, transparent);
        transition:
          transform 0.4s var(--g-spring),
          box-shadow 0.25s var(--g-out);
      }
      .input:hover ~ .thumb {
        transform: scale(1.1);
      }
      .input:active ~ .thumb {
        transform: scale(1.18);
        box-shadow:
          inset 0 0 0 3px var(--g-a),
          0 0 0 5px var(--g-a-soft),
          0 5px 12px -3px color-mix(in oklab, #000000 36%, transparent);
      }
      .input:focus-visible ~ .thumb {
        outline: 2px solid var(--g-a-text);
        outline-offset: 3px;
      }
      .ticks {
        position: absolute;
        left: 12px;
        right: 12px;
        top: 26px;
        height: 10px;
      }
      .tick {
        --t: 0;
        position: absolute;
        inset-inline-start: calc(var(--t) * 100%);
        top: 0;
        width: 2px;
        height: 6px;
        margin-inline-start: -1px;
        border-radius: 2px;
        background-color: var(--g-line);
        transform-origin: 50% 0;
        transition:
          background-color 0.2s linear,
          transform 0.45s var(--g-spring);
      }
      .tick.on {
        background-color: var(--g-a);
        transform: scaleY(1.5);
      }
      /* Near the ends the bubble stops a little short of the thumb, so it stays inside the component. */
      .pin {
        position: absolute;
        inset-inline-start: clamp(16px, var(--x), calc(100% - 16px));
        bottom: 100%;
        width: 0;
        height: 0;
        margin-bottom: 7px;
        pointer-events: none;
      }
      .bubble {
        position: absolute;
        inset-inline-start: 0;
        bottom: 0;
        display: inline-flex;
        align-items: baseline;
        gap: 1px;
        padding: 3px 9px;
        font-size: 13px;
        line-height: 16px;
        white-space: nowrap;
        color: var(--g-on-a);
        background-color: var(--g-a);
        border-radius: 9px;
        box-shadow:
          var(--g-glare),
          0 10px 20px -10px var(--g-a-glow);
        opacity: 0;
        transform: translateX(calc(-50% * var(--nd-dir))) translateY(10px) scale(0.5) rotate(0deg);
        transform-origin: 50% calc(100% + 8px);
        transition:
          opacity 0.18s linear,
          transform 0.5s var(--g-spring);
      }
      .bubble::after {
        content: "";
        position: absolute;
        left: 50%;
        bottom: -4px;
        width: 10px;
        height: 10px;
        margin-left: -5px;
        border-radius: 2px;
        background-color: var(--g-a);
        transform: rotate(45deg);
      }
      .bubble span {
        position: relative;
        z-index: 1;
      }
      .bubble small {
        position: relative;
        z-index: 1;
        font-size: 11px;
        font-weight: 650;
        letter-spacing: 0;
      }
      .input:active ~ .pin .bubble,
      .input:focus-visible ~ .pin .bubble {
        opacity: 1;
        transform: translateX(calc(-50% * var(--nd-dir))) translateY(0) scale(1)
          rotate(calc(var(--lean) * var(--nd-dir)));
      }
    `,
  ],
  render: (props, context) => {
    const { locale } = useLocale(context);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const { min, max, step } = props;
    const start = snap(props.value, min, max, step);
    // The page owns the starting value: a new `value`, scale or step moves the thumb.
    const [value, setValue] = useOwnedState(start);
    const [lean, setLean] = useState(0);
    useEffect(() => {
      if (lean === 0) return;
      const timer = setTimeout(() => {
        setLean(0);
      }, LEAN_MS);
      return () => {
        clearTimeout(timer);
      };
    }, [lean, value]);
    // Runs from 0 to 1 once, on first sight: the fill sweeps in, then follows the value at once.
    const entered = useTween(seen ? 1 : 0, 900);

    const decimals = stepDecimals(step, min);
    const text = formatFixed(locale, value, decimals);
    const reached = shareOf(value, min, max) * entered;
    const ticks = tickCount(min, max, step);
    const label = givenText(props.label) ?? "";
    const unit = props.unit?.trim() ?? "";
    const spoken = props.valueText ?? withUnit(text, unit);
    const field = useFormField({ value: String(value) });
    const disabled = props.disabled || field.disabled;
    const move = (event: Event) => {
      const next = snap(Number((event.currentTarget as HTMLInputElement).value), min, max, step);
      if (next === value) return;
      setLean(leanOf(next - value, max - min));
      setValue(next);
      emit("change", { value: next });
    };

    return (
      <div
        class={rootClass(props.theme, seen, "root", disabled && "nd-off")}
        ref={root}
        style={{ "--p": reached.toFixed(4), "--lean": `${String(lean)}deg` }}
      >
        {props.bare ? null : (
          <div class="head">
            <span class="label" aria-hidden="true">
              {label}
            </span>
            <span class="now nd-num" part={part("value")} aria-hidden="true">
              {text}
              {unit === "" ? null : <span class="nd-unit unit">{unit}</span>}
            </span>
          </div>
        )}
        <div class="body">
          <input
            class="input"
            aria-label={label}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            aria-valuetext={spoken}
            disabled={disabled}
            onInput={move}
          />
          <div class="track" part={part("track")} aria-hidden="true">
            <div class="fill" />
          </div>
          <div class="ticks" aria-hidden="true">
            {Array.from({ length: ticks }, (_, at) => (
              <i
                key={at}
                class={isLit(at, ticks, reached) ? "tick on" : "tick"}
                style={{ "--t": (at / (ticks - 1)).toFixed(4) }}
              />
            ))}
          </div>
          <div class="thumb" part={part("thumb")} aria-hidden="true" />
          {props.bare ? null : (
            <div class="pin" aria-hidden="true">
              <div class="bubble nd-num" part={part("bubble")}>
                <span>{text}</span>
                {unit === "" ? null : <small>{unit}</small>}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  },
});
