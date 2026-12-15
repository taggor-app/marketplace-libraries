/**
 * Range slider (`mm-range-slider`): one number picked on a scale.
 *
 * - a dotted rule with a block cursor for a thumb: the part already passed is a solid line of ink,
 *   and tick marks under it turn heavy as the value passes;
 * - a value block, inverted, shows above the thumb while it is held or focused;
 * - a real `<input type="range">` laid over the track, so the pointer, the keyboard and screen
 *   readers get the native slider;
 * - a form field: inside a `<form>` it submits its number under the element's `name`;
 * - `bare` keeps only the track, for a parent that shows the value itself.
 */
import { defineTaggorComponent, prop, useFormField, useLocale } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { formatFixed, UNIT_PROP, withUnit } from "../../../shared/format";
import { stepDecimals, shareOf, snap } from "../../../shared/numbers";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { isLit, tickCount } from "./range";

export default defineTaggorComponent({
  name: "mm-range-slider",
  tag: "mm-range-slider",
  title: "Range slider",
  description:
    "A slider for one number: a block cursor on a dotted rule, ticks that turn heavy as the value passes and an inverted value block above the thumb while it is held.",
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
    thumb: { description: "The thumb: a block cursor." },
    bubble: { description: "The value bubble above the thumb." },
    value: { description: "The number in the header." },
  },
  cssVars: { ...MM_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        --p: 0;
        --x: calc(8px + var(--p) * (100% - 16px));
        display: grid;
        gap: 0;
        padding: 6px 8px;
        container-type: inline-size;
      }
      .head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 2ch;
      }
      .label {
        font-size: 12.5px;
        color: var(--g-ink2);
      }
      .label::before {
        content: "// " / "";
        color: var(--g-ink3);
      }
      .now {
        display: inline-flex;
        align-items: baseline;
        gap: 0.5ch;
        font-size: 22px;
        line-height: 1;
      }
      .unit {
        --g-unit: 13px;
      }
      /* The lane above the track is the bubble's: it shows there without covering the label. */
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
        width: 16px;
        height: 24px;
      }
      .input::-moz-range-thumb {
        width: 16px;
        height: 24px;
        border: 0;
      }
      /* The track is a dotted rule; the part already passed is a solid line of ink. */
      .track {
        position: absolute;
        left: 0;
        right: 0;
        top: 13px;
        height: 2px;
        background-image: radial-gradient(circle, var(--g-ink3) 1px, transparent 1.4px);
        background-size: 6px 2px;
        background-repeat: repeat-x;
      }
      .fill {
        position: absolute;
        inset-inline-start: 0;
        top: -1px;
        bottom: -1px;
        width: var(--x);
        background-color: var(--g-ink);
      }
      /* The thumb is a block cursor: a tall cell of ink. */
      .thumb {
        position: absolute;
        inset-inline-start: var(--x);
        top: 14px;
        width: 12px;
        height: 24px;
        margin-block-start: -12px;
        margin-inline-start: -6px;
        border-radius: var(--g-r3);
        background-color: var(--g-ink);
      }
      .input:hover ~ .thumb {
        box-shadow:
          0 0 0 2px light-dark(#ffffff, #121212),
          0 0 0 3.5px var(--g-ink);
      }
      .input:focus-visible ~ .thumb {
        outline: 2px dashed var(--g-ink);
        outline-offset: 4px;
      }
      .ticks {
        position: absolute;
        left: 8px;
        right: 8px;
        top: 30px;
        height: 10px;
      }
      .tick {
        --t: 0;
        position: absolute;
        inset-inline-start: calc(var(--t) * 100%);
        top: 0;
        width: 1px;
        height: 5px;
        margin-inline-start: -0.5px;
        background-color: var(--g-ink3);
      }
      .tick.on {
        width: 2px;
        height: 8px;
        margin-inline-start: -1px;
        background-color: var(--g-ink);
      }
      /* Near the ends the bubble stops a little short of the thumb, so it stays inside the component. */
      .pin {
        position: absolute;
        inset-inline-start: clamp(16px, var(--x), calc(100% - 16px));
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
        gap: 0.5ch;
        padding: 2px 1ch;
        font-size: 13px;
        line-height: 16px;
        white-space: nowrap;
        color: var(--g-on-a);
        background-color: var(--g-ink);
        border-radius: var(--g-r3);
        visibility: hidden;
        transform: translateX(calc(-50% * var(--mm-dir)));
      }
      .bubble small {
        font-size: 11px;
        font-weight: 700;
      }
      .input:active ~ .pin .bubble,
      .input:focus-visible ~ .pin .bubble {
        visibility: visible;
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
      setValue(next);
      emit("change", { value: next });
    };

    return (
      <div
        class={rootClass(props.theme, "root", disabled && "mm-off")}
        ref={root}
        style={{ "--p": reached.toFixed(4) }}
      >
        {props.bare ? null : (
          <div class="head">
            <span class="label" aria-hidden="true">
              {label}
            </span>
            <span class="now mm-num" part={part("value")} aria-hidden="true">
              {text}
              {unit === "" ? null : <span class="mm-unit unit">{unit}</span>}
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
              <div class="bubble mm-num" part={part("bubble")}>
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
