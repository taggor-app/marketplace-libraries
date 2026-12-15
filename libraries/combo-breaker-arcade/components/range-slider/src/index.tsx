/**
 * Range slider (`cb-range-slider`): one number picked on a scale.
 *
 * - a thick track sunk in a well, filled with the accent, and a round key for a thumb that sits on
 *   a hard edge and presses down when grabbed; tick pegs under it pop up as the value passes;
 * - a value tag that pops up above the thumb while it is held or focused, and leans against the
 *   direction of the drag as if it trailed the thumb;
 * - a real `<input type="range">` laid over the track, so the pointer, the keyboard and screen
 *   readers get the native slider;
 * - a form field: inside a `<form>` it submits its number under the element's `name`;
 * - `bare` keeps only the track, for a parent that shows the value itself.
 */
import { defineTaggorComponent, prop, useFormField, useLocale } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css } from "../../../shared/css";
import { formatFixed, UNIT_PROP, withUnit } from "../../../shared/format";
import { stepDecimals, shareOf, snap } from "../../../shared/numbers";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { isLit, leanOf, tickCount } from "./range";

/** How long the bubble stays tilted after the last move, in ms. */
const LEAN_MS = 160;

export default defineTaggorComponent({
  name: "cb-range-slider",
  tag: "cb-range-slider",
  title: "Range slider",
  description:
    "A slider for one number: a round key rides a thick filled track, tick pegs pop up as the value passes and a value tag pops above the thumb and leans with the drag.",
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
  cssVars: { ...CB_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        --p: 0;
        --lean: 0deg;
        --x: calc(14px + var(--p) * (100% - 28px));
        display: grid;
        gap: 0;
        padding: 6px 14px;
        container-type: inline-size;
      }
      .head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
      }
      .label {
        font-family: var(--g-round);
        font-size: 15px;
        font-weight: 800;
      }
      .now {
        display: inline-flex;
        align-items: baseline;
        gap: 2px;
        padding: 2px 10px;
        font-size: 17px;
        line-height: 1.2;
        border: 2px solid var(--g-edge);
        border-radius: var(--g-pill);
        color: var(--g-on-a);
        background-color: var(--g-a);
      }
      .now .cb-unit {
        color: inherit;
      }
      .unit {
        --g-unit: 12px;
      }
      /* The lane above the track is the tag's: it pops up there without covering the label. */
      .body {
        position: relative;
        height: 44px;
        margin-top: 30px;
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
        width: 28px;
        height: 28px;
      }
      .input::-moz-range-thumb {
        width: 28px;
        height: 28px;
        border: 0;
      }
      .track {
        position: absolute;
        left: 0;
        right: 0;
        top: 7px;
        height: 16px;
        overflow: hidden;
        border: var(--g-bw) solid var(--g-edge);
        border-radius: var(--g-pill);
        background-color: var(--g-well);
        box-shadow: inset 0 3px 0 color-mix(in oklab, var(--g-edge) 14%, transparent);
      }
      .fill {
        position: absolute;
        inset-inline-start: 0;
        top: 0;
        bottom: 0;
        width: var(--x);
        background-color: var(--g-a);
        box-shadow:
          inset 0 3px 0 color-mix(in oklab, #ffffff 28%, transparent),
          inset 0 -3px 0 var(--g-a-edge);
      }
      .thumb {
        position: absolute;
        inset-inline-start: var(--x);
        top: 15px;
        width: 28px;
        height: 28px;
        margin: -14px 0 0 -14px;
        border: var(--g-bw) solid var(--g-edge);
        border-radius: 50%;
        background-color: #ffffff;
        box-shadow:
          0 var(--g-depth) 0 var(--g-edge),
          inset 0 -4px 0 #e6e1ff;
        transition:
          transform 0.07s ease-out,
          box-shadow 0.07s ease-out;
      }
      .thumb:dir(rtl) {
        margin: -14px -14px 0 0;
      }
      .input:hover ~ .thumb {
        transform: translateY(-1px);
      }
      .input:active ~ .thumb {
        transform: translateY(var(--g-depth));
        box-shadow:
          0 0 0 var(--g-edge),
          inset 0 -2px 0 #e6e1ff;
      }
      .input:focus-visible ~ .thumb {
        outline: 3px solid light-dark(var(--g-a-text), var(--g-lime));
        outline-offset: 4px;
      }
      .ticks {
        position: absolute;
        left: 14px;
        right: 14px;
        top: 30px;
        height: 12px;
      }
      .tick {
        --t: 0;
        position: absolute;
        inset-inline-start: calc(var(--t) * 100%);
        top: 0;
        width: 6px;
        height: 6px;
        margin-inline-start: -3px;
        border-radius: 50%;
        background-color: var(--g-line);
        transform-origin: 50% 0;
        transition:
          background-color 0.15s linear,
          transform 0.4s var(--g-pop);
      }
      .tick.on {
        background-color: var(--g-a);
        transform: translateY(2px) scale(1.35);
      }
      /* Near the ends the tag stops a little short of the thumb, so it stays inside the component. */
      .pin {
        position: absolute;
        inset-inline-start: clamp(18px, var(--x), calc(100% - 18px));
        bottom: 100%;
        width: 0;
        height: 0;
        margin-bottom: 4px;
        pointer-events: none;
      }
      .bubble {
        position: absolute;
        inset-inline-start: 0;
        bottom: 0;
        display: inline-flex;
        align-items: baseline;
        gap: 1px;
        padding: 3px 10px;
        font-size: 13.5px;
        line-height: 16px;
        white-space: nowrap;
        color: var(--g-on-play);
        background-color: var(--g-lime);
        border: 2px solid var(--g-edge);
        border-radius: var(--g-pill);
        box-shadow: 0 3px 0 var(--g-edge);
        opacity: 0;
        transform: translateX(calc(-50% * var(--cb-dir))) translateY(10px) scale(0.4) rotate(0deg);
        transform-origin: 50% calc(100% + 8px);
        transition:
          opacity 0.15s linear,
          transform 0.45s var(--g-pop);
      }
      .bubble span {
        position: relative;
      }
      .bubble small {
        position: relative;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0;
      }
      .input:active ~ .pin .bubble,
      .input:focus-visible ~ .pin .bubble {
        opacity: 1;
        transform: translateX(calc(-50% * var(--cb-dir))) translateY(0) scale(1)
          rotate(calc(var(--lean) * var(--cb-dir)));
      }
      @media (forced-colors: active) {
        .thumb {
          background-color: Canvas;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { locale } = useLocale(context);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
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

    const decimals = stepDecimals(step, min);
    const text = formatFixed(locale, value, decimals);
    const reached = shareOf(value, min, max);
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
        class={rootClass(props.theme, "root", disabled && "cb-off")}
        ref={root}
        style={{ "--p": reached.toFixed(4), "--lean": `${String(lean)}deg` }}
      >
        {props.bare ? null : (
          <div class="head">
            <span class="label" aria-hidden="true">
              {label}
            </span>
            <span class="now cb-num" part={part("value")} aria-hidden="true">
              {text}
              {unit === "" ? null : <span class="cb-unit unit">{unit}</span>}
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
              <div class="bubble cb-num" part={part("bubble")}>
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
