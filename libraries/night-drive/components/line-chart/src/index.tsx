/**
 * Line chart (`nd-line-chart`): one series over time. On first sight the line draws itself from
 * left to right, the area under it fades up and the last point pulses once; the pointer (or the
 * arrow keys) scrubs a hairline whose point snaps from value to value while a small tooltip
 * follows with a spring.
 *
 * - an SVG plot drawn in code (a monotone curve, so the line never invents a peak), stretched to
 *   the width with strokes that keep their weight;
 * - the plot is a `role="slider"` over the points (arrows, Page keys, Home, End), which reads
 *   each point as "label: value", plus the whole series as a visually hidden table;
 * - under `prefers-reduced-motion` the chart is simply drawn;
 * - built from other Night Drive components: the change is an `nd-delta-chip`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { areaPath, labelIndexes, lastChange, plotPoints } from "./line";
import { EXPORT_PARTS } from "../../../shared/parts";
import { nearestIndex, niceScale, smoothPath } from "../../../shared/charts";
import { css, cx } from "../../../shared/css";
import {
  DECIMALS_PROP,
  decimalsFor,
  formatCompact,
  formatFixed,
  formatPercent,
  UNIT_PROP,
  withUnit,
} from "../../../shared/format";
import { steppedIndex } from "../../../shared/keys";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen, useTween } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { DataTable } from "../../../shared/table";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-line-chart",
  tag: "nd-line-chart",
  title: "Line chart",
  description:
    "A line chart of one series: the line draws itself, the area fades up, and the pointer or the arrow keys scrub a point with a tooltip that follows.",
  props: {
    values: prop.array({
      description: "The series, one number per point, oldest first.",
      items: { type: "number", min: -1000000000, max: 1000000000 },
      maxItems: 60,
      default: [],
    }),
    labels: prop.array({
      description: "The label of each point, in the same order as values (its place by default).",
      items: { type: "string", maxLength: 16 },
      maxItems: 60,
    }),
    heading: prop.string({
      maxLength: 40,
      description: "What the series is.",
    }),
    unit: UNIT_PROP,
    decimals: DECIMALS_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    select: {
      description: "The visitor chose a point: a click on the chart, or Enter or Space on it.",
      detail: {
        type: "object",
        fields: {
          index: { type: "number", min: 0, max: 59 },
          label: { type: "string", maxLength: 60 },
          value: { type: "number", min: -1000000000, max: 1000000000 },
        },
        required: ["index", "label", "value"],
      },
    },
  },
  parts: {
    value: { description: "The big number: the last value of the series." },
    chip: { description: "The change chip." },
    plot: { description: "The plot area with the line." },
    tooltip: { description: "The tooltip of the scrubbed point." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      .root {
        display: grid;
        gap: 18px;
        width: 100%;
        max-width: 620px;
        margin: 0 auto;
        container-type: inline-size;
      }
      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 8px 16px;
      }
      .lead {
        display: grid;
        gap: 4px;
      }
      .foot {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 0 4px;
        font-size: 13px;
        color: var(--g-ink2);
        transition:
          opacity 0.5s 0.9s var(--g-out),
          transform 0.7s 0.9s var(--g-spring);
      }
      .nd-wait .foot {
        opacity: 0;
        transform: translateY(8px);
      }
      .body {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 8px 10px;
        padding-inline-end: 7px;
      }
      .y {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        font-size: 12px;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
        text-align: end;
        color: var(--g-ink2);
      }
      .y span {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        height: 0;
        white-space: nowrap;
      }
      .plot {
        --x: 100;
        --y: 0;
        position: relative;
        height: clamp(150px, 40cqw, 230px);
        border-radius: 4px;
        cursor: crosshair;
        touch-action: pan-y;
      }
      .plot:focus-visible {
        outline-offset: 4px;
      }
      .plot svg {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      .grid {
        fill: none;
        stroke: var(--g-line);
        stroke-width: 1;
        stroke-dasharray: 2 5;
        vector-effect: non-scaling-stroke;
      }
      .grid.base {
        stroke-dasharray: none;
      }
      .area {
        fill: url(#fade);
        transform-box: fill-box;
        transition:
          opacity 0.9s 0.5s var(--g-out),
          transform 1.1s 0.5s var(--g-out);
      }
      .nd-wait .area {
        opacity: 0;
        transform: translateY(14%);
      }
      .stop-a {
        stop-color: var(--g-a);
        stop-opacity: 0.3;
      }
      .stop-b {
        stop-color: var(--g-a);
        stop-opacity: 0;
      }
      .draw {
        position: absolute;
        inset: 0;
        clip-path: inset(-12px -12px -12px -12px);
        filter: drop-shadow(0 8px 10px var(--g-a-glow));
        transition: clip-path 1.3s var(--g-out);
      }
      .nd-wait .draw {
        clip-path: inset(-12px 100% -12px -12px);
      }
      .line {
        fill: none;
        stroke: var(--g-a);
        stroke-width: 2.5;
        stroke-linecap: round;
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
      }
      .end {
        position: absolute;
        width: 0;
        height: 0;
        transition: transform 0.6s 1.05s var(--g-spring);
      }
      .nd-wait .end {
        transform: scale(0);
      }
      .end::before {
        content: "";
        position: absolute;
        inset: -5.5px;
        border-radius: 50%;
        background-color: var(--g-raise);
        box-shadow: inset 0 0 0 3px var(--g-a);
      }
      .end::after {
        content: "";
        position: absolute;
        inset: -5.5px;
        border-radius: 50%;
        box-shadow: 0 0 0 2px var(--g-a);
        opacity: 0;
        animation: ping 1.2s var(--g-out) 1.35s 1 both;
      }
      .nd-wait .end::after {
        animation: none;
      }
      @keyframes ping {
        from {
          opacity: 0.8;
          transform: scale(1);
        }
        to {
          opacity: 0;
          transform: scale(4.2);
        }
      }
      .cursor {
        position: absolute;
        inset: 0;
        opacity: 0;
        pointer-events: none;
        transform: translateX(calc(var(--x) * 1%));
        transition:
          opacity 0.2s linear,
          transform 0.42s var(--g-spring);
      }
      .plot.on .cursor {
        opacity: 1;
      }
      .hair {
        position: absolute;
        inset: -6px auto 0 -0.5px;
        width: 1px;
        background-image: linear-gradient(to bottom, transparent, var(--g-ink3) 18%, var(--g-ink3));
      }
      .ride {
        position: absolute;
        inset: 0;
        transform: translateY(calc(var(--y) * 1%));
        transition: transform 0.42s var(--g-spring);
      }
      .dot {
        position: absolute;
        inset: -7px auto auto -7px;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background-color: var(--g-raise);
        box-shadow:
          inset 0 0 0 3.5px var(--g-a),
          0 0 0 6px var(--g-a-soft);
      }
      .tip {
        position: absolute;
        inset: 0 auto auto 0;
        display: flex;
        align-items: baseline;
        gap: 6px;
        transform: translate(calc(var(--x) * -1%), calc(-100% - 16px));
        transition: transform 0.42s var(--g-spring);
      }
      .tip.under {
        transform: translate(calc(var(--x) * -1%), 16px);
      }
      .tip b {
        font-weight: 650;
        font-variant-numeric: tabular-nums;
      }
      .tip span {
        opacity: 0.7;
      }
      .x {
        position: relative;
        grid-column: 2;
        height: 18px;
        font-size: 12px;
        font-weight: 500;
        color: var(--g-ink2);
      }
      .x span {
        --p: 0;
        position: absolute;
        inset: 0 auto auto calc(var(--p) * 1%);
        white-space: nowrap;
        transform: translateX(calc(var(--p) * -1%));
        transition: opacity 0.5s var(--g-out);
        transition-delay: calc(var(--p) * 9ms + 200ms);
      }
      .nd-wait .x span {
        opacity: 0;
      }
      @container (max-width: 420px) {
        .value {
          font-size: 40px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const values = props.values;
    const lastIndex = values.length - 1;
    const [at, setAt] = useState(lastIndex);
    const [on, setOn] = useState(false);

    const choose = (index: number) => {
      context.emit("select", { index, label: labelOf(index), value: values[index] ?? 0 });
    };
    const labelOf = (index: number): string => props.labels?.[index] ?? String(index + 1);
    const decimals = decimalsFor(props.decimals, values);
    const number = (value: number): string =>
      withUnit(formatFixed(locale, value, decimals), props.unit);
    const compact = (value: number): string => withUnit(formatCompact(locale, value), props.unit);

    const scale = niceScale(values);
    const points = plotPoints(values, scale);
    const line = smoothPath(points);
    const current = Math.min(at, lastIndex);
    const point = points[current] ?? { x: 100, y: 0 };
    const end = points[lastIndex] ?? point;
    const last = values[lastIndex] ?? 0;
    const shown = useTween(seen ? last : scale.min);
    const change = lastChange(values);
    const title = givenText(props.heading) ?? "";

    const scrub = (event: PointerEvent) => {
      const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
      if (box.width <= 0) return;
      setAt(nearestIndex((event.clientX - box.left) / box.width, values.length));
      setOn(true);
    };

    // Nothing to show until the page gives its content.
    if (values.length === 0)
      return <figure class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <figure class={rootClass(props.theme, seen, "root")} ref={root}>
        <figcaption class="head">
          <div class="lead">
            <span class="nd-cap">{title}</span>
            <p class="nd-big value nd-num" part={part("value")}>
              <span class="nd-sr">{number(last)}</span>
              <span aria-hidden="true">{formatFixed(locale, shown, decimals)}</span>
              {props.unit === undefined ? null : (
                <span class="nd-unit" aria-hidden="true">
                  {props.unit}
                </span>
              )}
            </p>
          </div>
          {change === 0 ? null : (
            <p class="foot">
              <nd-delta-chip
                exportparts={EXPORT_PARTS["nd-delta-chip"]}
                part={part("chip")}
                delta={change}
                locale={locale}
              >
                {formatPercent(locale, change)}
              </nd-delta-chip>
              <span>{t("versus", { label: labelOf(lastIndex - 1) })}</span>
            </p>
          )}
        </figcaption>

        <div class="body">
          <div class="y" aria-hidden="true">
            {[...scale.ticks].reverse().map((tick) => (
              <span key={tick}>{compact(tick)}</span>
            ))}
          </div>
          <div
            class={cx("plot", on && "on")}
            part={part("plot")}
            role="slider"
            tabIndex={0}
            aria-label={title === "" ? undefined : t("explore", { title })}
            aria-valuemin={0}
            aria-valuemax={lastIndex}
            aria-valuenow={current}
            aria-valuetext={t("point", {
              label: labelOf(current),
              value: number(values[current] ?? 0),
            })}
            style={{ "--x": String(point.x), "--y": String(point.y) }}
            onPointerMove={scrub}
            onPointerDown={scrub}
            onPointerLeave={() => {
              setOn(false);
            }}
            onFocus={() => {
              setOn(true);
            }}
            onBlur={() => {
              setOn(false);
            }}
            onClick={() => {
              choose(current);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setOn(false);
                return;
              }
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                choose(current);
                return;
              }
              const next = steppedIndex(event.key, current, values.length, {
                page: Math.max(1, Math.round(values.length / 10)),
              });
              if (next === undefined) return;
              event.preventDefault();
              setAt(next);
              setOn(true);
            }}
          >
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" class="stop-a" />
                  <stop offset="1" class="stop-b" />
                </linearGradient>
              </defs>
              {scale.ticks.map((tick, index) => {
                const y = 100 - (index / (scale.ticks.length - 1)) * 100;
                return (
                  <path
                    key={tick}
                    class={cx("grid", index === 0 && "base")}
                    d={`M0 ${String(y)}H100`}
                  />
                );
              })}
              <path class="area" d={areaPath(line, points)} />
            </svg>
            <div class="draw" aria-hidden="true">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                <path class="line" d={line} />
              </svg>
            </div>
            <span
              class="end"
              aria-hidden="true"
              style={{ left: `${String(end.x)}%`, top: `${String(end.y)}%` }}
            />
            <div class="cursor" aria-hidden="true">
              <span class="hair" />
              <div class="ride">
                <span class="dot" />
                <span class={cx("nd-tip", "tip", point.y < 26 && "under")} part={part("tooltip")}>
                  <b>{number(values[current] ?? 0)}</b>
                  <span>{labelOf(current)}</span>
                </span>
              </div>
            </div>
          </div>
          <div class="x" aria-hidden="true">
            {labelIndexes(values.length).map((index) => (
              <span key={index} style={{ "--p": String(points[index]?.x ?? 0) }}>
                {labelOf(index)}
              </span>
            ))}
          </div>
        </div>

        <DataTable
          caption={title}
          head={[t("period"), t("value")]}
          rows={values.map((value, index) => [labelOf(index), number(value)])}
        />
      </figure>
    );
  },
});
