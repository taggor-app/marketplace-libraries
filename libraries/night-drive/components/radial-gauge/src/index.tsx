/**
 * Radial gauge (`nd-radial-gauge`): a dial that shows one number on a scale. On first sight the
 * arc sweeps to the amount with a spring, the ticks around it light up one after the other and
 * the number counts up; a new `amount` plays the same move from where it was.
 *
 * - an SVG dial drawn in code (a 240 degree arc, a tick ring, a thumb that rides the arc's end);
 * - `role="meter"` with the amount, the range and a readable text, so the dial is one sentence
 *   to a screen reader;
 * - under `prefers-reduced-motion` the dial is simply at its amount;
 * - built from other Night Drive components: the change is an `nd-delta-chip`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css } from "../../../shared/css";
import {
  DECIMALS_PROP,
  decimalsFor,
  formatFixed,
  UNIT_PROP,
  withUnit,
} from "../../../shared/format";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen, useTween } from "../../../shared/motion";
import { shareOf } from "../../../shared/numbers";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { arcLength, litTicks, SWEEP, TICKS } from "./dial";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** The dial's geometry, in the units of the SVG view box. */
const SIZE = 240;
const CENTER = SIZE / 2;
const RADIUS = 86;
const TICK_INNER = 104;
const TICK_OUTER = 112;
/** Where the arc starts, in degrees clockwise from the positive x axis. */
const START = 90 + (360 - SWEEP) / 2;

export default defineTaggorComponent({
  name: "nd-radial-gauge",
  tag: "nd-radial-gauge",
  title: "Radial gauge",
  description:
    "A dial for one number on a scale: the arc sweeps, the ticks light up and the number counts up on first sight.",
  props: {
    amount: prop.number({
      min: -1000000,
      max: 1000000,
      default: 0,
      description: "The number the dial shows.",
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
    label: prop.string({ maxLength: 40, description: "What the number is." }),
    unit: UNIT_PROP,
    decimals: DECIMALS_PROP,
    delta: prop.number({
      min: -1000000,
      max: 1000000,
      default: 0,
      description: "Change against the previous period; 0 hides the chip.",
    }),
    note: prop.string({ maxLength: 40, description: "A short text next to the change chip." }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    dial: { description: "The SVG dial." },
    value: { description: "The big number." },
    chip: { description: "The change chip." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        container-type: inline-size;
        position: relative;
        display: grid;
        justify-items: center;
        width: 100%;
        max-width: 340px;
        margin-inline: auto;
        --turn: 0deg;
        --arc: 0;
      }
      .root svg {
        display: block;
        width: 100%;
        height: auto;
        overflow: visible;
      }
      .track {
        fill: none;
        stroke: var(--g-fill2);
        stroke-width: 16;
        stroke-linecap: round;
      }
      .arc {
        fill: none;
        stroke: url(#sweep);
        stroke-width: 16;
        stroke-linecap: round;
        stroke-dasharray: var(--arc) 360;
        transition: stroke-dasharray 1.3s var(--g-spring);
      }
      .glow {
        fill: none;
        stroke: var(--g-a-glow);
        stroke-width: 16;
        stroke-linecap: round;
        stroke-dasharray: var(--arc) 360;
        filter: blur(10px);
        opacity: 0.55;
        transition: stroke-dasharray 1.3s var(--g-spring);
      }
      .tick {
        stroke: var(--g-line);
        stroke-width: 2;
        stroke-linecap: round;
        transition: stroke 0.25s linear;
      }
      .tick.on {
        stroke: var(--g-a);
      }
      .hand {
        transform-origin: 120px 120px;
        transform: rotate(var(--turn));
        transition: transform 1.3s var(--g-spring);
      }
      .thumb {
        fill: var(--g-raise);
        stroke: var(--g-a);
        stroke-width: 3;
        filter: drop-shadow(0 2px 4px color-mix(in oklab, #000000 30%, transparent));
      }
      .nd-wait .arc,
      .nd-wait .glow {
        stroke-dasharray: 0 360;
      }
      .nd-wait .hand {
        transform: rotate(0deg);
      }
      .stop-a {
        stop-color: color-mix(in oklab, var(--g-a) 55%, var(--g-raise));
      }
      .stop-b {
        stop-color: var(--g-a);
      }
      .center {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 2px;
        padding-top: 6%;
        text-align: center;
        pointer-events: none;
      }
      .label {
        font-size: 13px;
        font-weight: 550;
        letter-spacing: 0.01em;
        color: var(--g-ink2);
      }
      .value {
        display: flex;
        align-items: baseline;
        gap: 3px;
        font-size: clamp(44px, 21cqw, 68px);
        line-height: 1;
      }
      .unit {
        --g-unit: 0.36em;
      }
      .foot {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin-top: -6px;
        font-size: 13px;
        color: var(--g-ink2);
        transition:
          opacity 0.5s 0.7s var(--g-out),
          transform 0.7s 0.7s var(--g-spring);
      }
      .nd-wait .foot {
        opacity: 0;
        transform: translateY(8px);
      }
      .end {
        fill: var(--g-ink3);
        font-size: 10.5px;
        font-weight: 550;
        text-anchor: middle;
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);

    const share = shareOf(props.amount, props.min, props.max);
    const shown = useTween(seen ? props.amount : props.min);
    const lit = litTicks(shareOf(shown, props.min, props.max));
    const decimals = decimalsFor(props.decimals, [props.amount]);
    const number = (value: number) => formatFixed(locale, value, decimals);
    const label = givenText(props.label) ?? "";

    return (
      <div
        class={rootClass(props.theme, seen, "root")}
        ref={root}
        style={{ "--arc": String(arcLength(share)), "--turn": `${String(share * SWEEP)}deg` }}
      >
        <svg
          viewBox={`0 0 ${String(SIZE)} 206`}
          part={part("dial")}
          role="meter"
          aria-valuemin={props.min}
          aria-valuemax={props.max}
          aria-valuenow={props.amount}
          aria-valuetext={t("meter", {
            label,
            value: withUnit(number(props.amount), props.unit),
            min: number(props.min),
            max: number(props.max),
          })}
          aria-label={label}
        >
          <defs>
            <linearGradient id="sweep" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" class="stop-a" />
              <stop offset="1" class="stop-b" />
            </linearGradient>
          </defs>
          <g aria-hidden="true">
            {Array.from({ length: TICKS }, (_, at) => {
              const angle = ((START + (at / (TICKS - 1)) * SWEEP) * Math.PI) / 180;
              const cos = Math.cos(angle);
              const sin = Math.sin(angle);
              return (
                <line
                  key={at}
                  class={at < lit ? "tick on" : "tick"}
                  x1={(CENTER + cos * TICK_INNER).toFixed(2)}
                  y1={(CENTER + sin * TICK_INNER).toFixed(2)}
                  x2={(CENTER + cos * TICK_OUTER).toFixed(2)}
                  y2={(CENTER + sin * TICK_OUTER).toFixed(2)}
                />
              );
            })}
            <g transform={`rotate(${String(START)} ${String(CENTER)} ${String(CENTER)})`}>
              <circle
                class="track"
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                pathLength={360}
                stroke-dasharray={`${String(SWEEP)} 360`}
              />
              <circle class="glow" cx={CENTER} cy={CENTER} r={RADIUS} pathLength={360} />
              <circle class="arc" cx={CENTER} cy={CENTER} r={RADIUS} pathLength={360} />
              <g class="hand">
                <circle class="thumb" cx={CENTER + RADIUS} cy={CENTER} r={6.5} />
              </g>
            </g>
            <text class="end" x="46" y="190">
              {number(props.min)}
            </text>
            <text class="end" x="194" y="190">
              {number(props.max)}
            </text>
          </g>
        </svg>

        <div class="center" aria-hidden="true">
          <span class="label">{label}</span>
          <span class="value nd-num" part={part("value")}>
            {number(shown)}
            {props.unit === undefined ? null : <span class="nd-unit unit">{props.unit}</span>}
          </span>
        </div>

        {props.delta === 0 ? null : (
          <p class="foot">
            <nd-delta-chip
              exportparts={EXPORT_PARTS["nd-delta-chip"]}
              part={part("chip")}
              delta={props.delta}
              unit=""
              locale={locale}
            >
              {number(props.delta)}
            </nd-delta-chip>
            <span>{givenText(props.note)}</span>
          </p>
        )}
      </div>
    );
  },
});
