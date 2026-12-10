/**
 * Dial knob (`nd-dial-knob`): one number set by turning a knob.
 *
 * - a softly raised knob in a well, with a notch that points at the value and a ring of ticks
 *   lit up to it; the number rolls in the center;
 * - a drag around the knob that turns it (the pointer is captured on the dial itself and never
 *   jumps across the gap under it), and the slider keys: arrows, Page Up and Down, Home and End;
 * - `role="slider"` with the value, the range and a readable text;
 * - on first sight the knob turns from the start of the scale to its value and the ticks light
 *   up one after the other;
 * - a form field: inside a `<form>` it submits its number under the element's `name`.
 */
import { defineTaggorComponent, prop, useFormField, useLocale } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { keyValue, litTicks, pointerShare, START, steady, SWEEP, TICKS } from "./knob";
import { css, cx } from "../../../shared/css";
import { formatFixed, UNIT_PROP, withUnit } from "../../../shared/format";
import { useSeen, useTween } from "../../../shared/motion";
import { stepDecimals, shareOf, snap } from "../../../shared/numbers";
import { Roll, rollStyles } from "../../../shared/roll";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

/** The dial's geometry, in the units of the SVG view box. */
const SIZE = 200;
const CENTER = SIZE / 2;
const TICK_INNER = 83;
const TICK_OUTER = 91;

export default defineTaggorComponent({
  name: "nd-dial-knob",
  tag: "nd-dial-knob",
  title: "Dial knob",
  description:
    "A rotary knob for one number: drag around it or use the arrow keys, the ticks light up to the value and the number rolls in the center.",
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
    label: prop.string({ maxLength: 30, description: "What the number is." }),
    unit: UNIT_PROP,
    disabled: DISABLED_PROP,
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor turned the knob.",
      detail: {
        type: "object",
        fields: { value: { type: "number", min: -1000000, max: 1000000 } },
        required: ["value"],
      },
      composed: false,
    },
  },
  parts: {
    dial: { description: "The knob with its ring of ticks." },
    value: { description: "The number in the center." },
    label: { description: "The label under the knob." },
  },
  cssVars: { ...ND_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    rollStyles,
    css`
      .root {
        --turn: 0deg;
        position: relative;
        display: grid;
        justify-items: center;
        width: 100%;
        max-width: 232px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .dial {
        position: relative;
        width: 100%;
        border-radius: 50%;
        cursor: grab;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
      }
      .dial:focus-visible {
        outline: none;
      }
      .root.held .dial {
        cursor: grabbing;
      }
      .root svg {
        display: block;
        width: 100%;
        height: auto;
        overflow: visible;
      }
      .tick {
        stroke: var(--g-line);
        stroke-width: 2.4;
        stroke-linecap: round;
        transition: stroke 0.25s linear;
      }
      .tick.on {
        stroke: var(--g-a);
      }
      .well {
        fill: var(--g-fill2);
      }
      .knob {
        transform-origin: 100px 100px;
        transition: transform 0.45s var(--g-spring);
      }
      .root.held .knob {
        transform: scale(0.975);
      }
      /* A machined look from three pieces: a face that goes from light at the top to a darker mix at the bottom, a rim line that is bright only at the top, and a cap inset by a few units whose sheen runs the other way, so the band between them reads as a chamfer. */
      .face {
        fill: url(#face);
        stroke: url(#rim);
        stroke-width: 1.2;
        filter: drop-shadow(0 1px 1px color-mix(in oklab, #000000 18%, transparent))
          drop-shadow(0 10px 12px color-mix(in oklab, #000000 28%, transparent));
      }
      .face-a {
        stop-color: light-dark(var(--g-raise), color-mix(in oklab, var(--g-raise) 84%, #ffffff));
      }
      .face-b {
        stop-color: light-dark(
          color-mix(in oklab, var(--g-raise) 90%, #000000),
          color-mix(in oklab, var(--g-raise) 74%, #000000)
        );
      }
      .rim-a {
        stop-color: light-dark(#ffffff, color-mix(in oklab, #ffffff 34%, transparent));
      }
      .rim-b {
        stop-color: color-mix(in oklab, #000000 16%, transparent);
      }
      .cap {
        fill: url(#cap);
        stroke: color-mix(in oklab, #000000 9%, transparent);
        stroke-width: 0.8;
      }
      .cap-a {
        stop-color: light-dark(
          color-mix(in oklab, var(--g-raise) 95%, #000000),
          color-mix(in oklab, var(--g-raise) 88%, #000000)
        );
      }
      .cap-b {
        stop-color: light-dark(var(--g-raise), color-mix(in oklab, var(--g-raise) 94%, #ffffff));
      }
      .focus {
        fill: none;
        stroke: var(--g-a-text);
        stroke-width: 2;
        opacity: 0;
      }
      .dial:focus-visible .focus {
        opacity: 1;
      }
      .hand {
        transform-origin: 100px 100px;
        transform: rotate(var(--turn));
      }
      /* A key moves the notch with the spring; a drag and the first-sight turn drive it frame by frame. */
      .root.step .hand {
        transition: transform 0.6s var(--g-spring);
      }
      .slot {
        stroke: color-mix(in oklab, #000000 22%, transparent);
        stroke-width: 6.5;
        stroke-linecap: round;
      }
      .notch {
        stroke: var(--g-a);
        stroke-width: 3.6;
        stroke-linecap: round;
      }
      .center {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        pointer-events: none;
      }
      .value {
        display: flex;
        align-items: baseline;
        gap: 2px;
        font-size: 28px;
        line-height: 1;
      }
      .unit {
        --g-unit: 13px;
      }
      .label {
        margin: -27px 0 0;
        max-width: 46%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 13px;
        font-weight: 550;
        text-align: center;
        color: var(--g-ink2);
        transition:
          opacity 0.5s 0.5s var(--g-out),
          transform 0.7s 0.5s var(--g-spring);
      }
      .nd-wait .label {
        opacity: 0;
        transform: translateY(8px);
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
    // The page owns the starting value: a new `value`, scale or step turns the knob.
    const [value, setValue] = useOwnedState(start);
    const [mode, setMode] = useState<"free" | "held" | "step">("free");
    // Runs from 0 to 1 once, on first sight: the knob turns in, then follows the value at once.
    const entered = useTween(seen ? 1 : 0, 1100);

    const decimals = stepDecimals(step, min);
    const number = (shown: number) => formatFixed(locale, shown, decimals);
    const share = shareOf(value, min, max) * entered;
    const lit = litTicks(share);
    const label = givenText(props.label) ?? "";
    const unit = props.unit?.trim() ?? "";
    const field = useFormField({ value: String(value) });
    const disabled = props.disabled || field.disabled;
    const change = (next: number) => {
      if (disabled || next === value) return;
      setValue(next);
      emit("change", { value: next });
    };
    const turnTo = (event: PointerEvent, guarded: boolean) => {
      const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const named = pointerShare(
        event.clientX - (box.left + box.width / 2),
        event.clientY - (box.top + box.height / 2),
      );
      if (named === undefined) return;
      const to = guarded ? steady(shareOf(value, min, max), named) : named;
      change(snap(min + to * (max - min), min, max, step));
    };

    return (
      <div
        class={rootClass(props.theme, seen, "root", mode !== "free" && mode, disabled && "nd-off")}
        ref={root}
        style={{ "--turn": `${(share * SWEEP).toFixed(2)}deg` }}
      >
        <div
          class="dial"
          part={part("dial")}
          role="slider"
          tabIndex={0}
          aria-disabled={disabled ? "true" : undefined}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={withUnit(number(value), unit)}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
            setMode("held");
            turnTo(event, false);
          }}
          onPointerMove={(event) => {
            if (mode === "held") turnTo(event, true);
          }}
          onPointerUp={() => {
            setMode("free");
          }}
          onPointerCancel={() => {
            setMode("free");
          }}
          onKeyDown={(event) => {
            const next = keyValue(event.key, value, min, max, step);
            if (next === undefined) return;
            event.preventDefault();
            setMode("step");
            change(next);
          }}
        >
          <svg viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`} aria-hidden="true">
            <defs>
              <linearGradient id="face" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" class="face-a" />
                <stop offset="1" class="face-b" />
              </linearGradient>
              <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" class="rim-a" />
                <stop offset="1" class="rim-b" />
              </linearGradient>
              <linearGradient id="cap" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" class="cap-a" />
                <stop offset="1" class="cap-b" />
              </linearGradient>
            </defs>
            {Array.from({ length: TICKS }, (_, at) => {
              const angle = ((START + (at / (TICKS - 1)) * SWEEP) * Math.PI) / 180;
              const cos = Math.cos(angle);
              const sin = Math.sin(angle);
              return (
                <line
                  key={at}
                  class={cx("tick", at < lit && "on")}
                  x1={(CENTER + cos * TICK_INNER).toFixed(2)}
                  y1={(CENTER + sin * TICK_INNER).toFixed(2)}
                  x2={(CENTER + cos * TICK_OUTER).toFixed(2)}
                  y2={(CENTER + sin * TICK_OUTER).toFixed(2)}
                />
              );
            })}
            <circle class="well" cx={CENTER} cy={CENTER} r={72} />
            <g class="knob">
              <circle class="face" cx={CENTER} cy={CENTER} r={62} />
              <circle class="cap" cx={CENTER} cy={CENTER} r={56} />
              <g transform={`rotate(${String(START)} ${String(CENTER)} ${String(CENTER)})`}>
                <g class="hand">
                  <line class="slot" x1={CENTER + 41} y1={CENTER} x2={CENTER + 50} y2={CENTER} />
                  <line class="notch" x1={CENTER + 41} y1={CENTER} x2={CENTER + 50} y2={CENTER} />
                </g>
              </g>
            </g>
            <circle class="focus" cx={CENTER} cy={CENTER} r={76} />
          </svg>
          <div class="center" aria-hidden="true">
            <span class="value nd-num" part={part("value")}>
              <Roll text={number(seen ? value : min)} />
              {unit === "" ? null : <span class="nd-unit unit">{unit}</span>}
            </span>
          </div>
        </div>
        <p class="label" part={part("label")} aria-hidden="true">
          {label}
        </p>
      </div>
    );
  },
});
