/**
 * Bar chart (`nd-bar-chart`): one series as bars. On first sight the bars grow one after the
 * other with a spring overshoot, the tallest in the accent and the rest in an ink fill; hovering
 * or focusing a bar lifts it, shows its value on top and dims the others.
 *
 * - bars drawn in code on a readable scale from zero, with hairline grid values;
 * - the plot is a `role="slider"` over the bars (arrows, Home, End; Enter or Space selects),
 *   which reads each bar as "label: value", plus the whole series as a visually hidden table;
 * - under `prefers-reduced-motion` the bars are simply at their height.
 *
 * One component on purpose: the bars are marks of one plot, read through one slider.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { niceScale } from "../../../shared/charts";
import { css, cx } from "../../../shared/css";
import {
  DECIMALS_PROP,
  decimalsFor,
  formatCompact,
  formatFixed,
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

import { barHeight, peakIndex, total } from "./bars";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-bar-chart",
  tag: "nd-bar-chart",
  title: "Bar chart",
  description:
    "A bar chart of one series: the bars grow one after the other with a spring, the tallest in the accent, and a hovered or focused bar lifts and shows its value.",
  props: {
    values: prop.array({
      description: "The series, one number per bar, each zero or more.",
      items: { type: "number", min: 0, max: 1000000000 },
      maxItems: 24,
      default: [],
    }),
    labels: prop.array({
      description: "The label of each bar, in the same order as values (its place by default).",
      items: { type: "string", maxLength: 12 },
      maxItems: 24,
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
      description: "The visitor clicked a bar, or pressed Enter or Space on it.",
      detail: {
        type: "object",
        fields: {
          index: { type: "number", min: 0, max: 23 },
          label: { type: "string", maxLength: 12 },
          value: { type: "number", min: 0, max: 1000000000 },
        },
        required: ["index", "label", "value"],
      },
    },
  },
  parts: {
    value: { description: "The big number: the total of the series." },
    plot: { description: "The plot area with the bars." },
    bar: { description: "Each bar." },
    tooltip: { description: "The value shown on top of the highlighted bar." },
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
        max-width: 560px;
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
      .note {
        margin-left: 5px;
        font-size: 13px;
        font-weight: 500;
        letter-spacing: 0;
        color: var(--g-ink2);
      }
      .best {
        margin: 0 0 4px;
        transition:
          opacity 0.5s 0.8s var(--g-out),
          transform 0.7s 0.8s var(--g-spring);
      }
      .nd-wait .best {
        opacity: 0;
        transform: translateY(8px);
      }
      .body {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 0 10px;
        padding-bottom: 26px;
      }
      .y {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        font-size: 12px;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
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
        position: relative;
        height: clamp(150px, 40cqw, 220px);
        border-radius: 4px;
      }
      .plot:focus-visible {
        outline-offset: 4px;
      }
      .grid {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .grid i {
        height: 0;
        border-top: 1px dashed var(--g-line);
      }
      .grid i:last-child {
        border-top-style: solid;
      }
      .bars {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: stretch;
        justify-content: space-around;
        gap: clamp(3px, 2.2cqw, 14px);
        padding-inline: clamp(0px, 1.5cqw, 10px);
      }
      .col {
        --h: 0;
        --i: 0;
        --p: 50;
        position: relative;
        flex: 1 1 0;
        min-width: 0;
        max-width: 46px;
        cursor: pointer;
      }
      .stem {
        position: absolute;
        inset: auto 0 0;
        height: calc(var(--h) * 1%);
        min-height: 3px;
        transition: transform 0.45s var(--g-spring);
      }
      .col.on .stem {
        transform: translateY(-5px);
      }
      .bar {
        position: absolute;
        inset: 0;
        border-radius: min(var(--g-r3), 9px) min(var(--g-r3), 9px) 3px 3px;
        background-color: color-mix(in oklab, var(--g-ink) 17%, transparent);
        transform-origin: 50% 100%;
        transition:
          transform 0.9s var(--g-spring),
          opacity 0.25s linear,
          background-color 0.25s linear;
        transition-delay: calc(var(--i) * 70ms), 0s, 0s;
      }
      .nd-wait .bar {
        transform: scaleY(0);
      }
      .col.peak .bar {
        background-color: var(--g-a);
        background-image: linear-gradient(
          to top,
          color-mix(in oklab, var(--g-a) 58%, var(--g-raise)),
          var(--g-a)
        );
        box-shadow: 0 16px 24px -16px var(--g-a-glow);
      }
      .plot.on .col:not(.on) .bar {
        opacity: 0.38;
      }
      .plot.on .col.peak:not(.on) .bar {
        opacity: 0.6;
      }
      .col.on:not(.peak) .bar {
        background-color: color-mix(in oklab, var(--g-ink) 62%, transparent);
      }
      .tip {
        position: absolute;
        inset: auto auto calc(var(--h) * 1% + 15px) calc(var(--p) * 1%);
        z-index: 1;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        opacity: 0;
        transform: translate(calc(var(--p) * -1%), 8px) scale(0.9);
        transition:
          opacity 0.18s linear,
          transform 0.45s var(--g-spring);
      }
      .col.on .tip {
        opacity: 1;
        transform: translate(calc(var(--p) * -1%), 0);
      }
      .name {
        position: absolute;
        inset: calc(100% + 9px) auto auto 50%;
        font-size: 12px;
        font-weight: 500;
        white-space: nowrap;
        color: var(--g-ink2);
        transform: translateX(-50%);
        transition:
          color 0.2s linear,
          opacity 0.5s var(--g-out);
        transition-delay: 0s, calc(var(--i) * 70ms + 150ms);
      }
      .nd-wait .name {
        opacity: 0;
      }
      .col.on .name,
      .col.peak .name {
        color: var(--g-ink);
      }
      .col.peak .name {
        font-weight: 650;
      }
      @container (max-width: 420px) {
        .value {
          font-size: 40px;
        }
        .root.many .col:nth-child(even) .name {
          visibility: hidden;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const values = props.values;
    const peak = peakIndex(values);
    const [at, setAt] = useState(Math.max(0, peak));
    const [on, setOn] = useState(false);

    const labelOf = (index: number): string => props.labels?.[index] ?? String(index + 1);
    const decimals = decimalsFor(props.decimals, values);
    const digits = (value: number): string => formatFixed(locale, value, decimals);
    const number = (value: number): string => withUnit(digits(value), props.unit);

    // A bar grows from zero, so the scale holds zero too.
    const scale = niceScale([0, ...values]);
    const sum = total(values);
    const shown = useTween(seen ? sum : 0);
    const current = Math.min(at, values.length - 1);
    const title = givenText(props.heading) ?? "";
    const pick = (index: number) => {
      emit("select", { index, label: labelOf(index), value: values[index] ?? 0 });
    };

    // Nothing to show until the page gives its content.
    if (values.length === 0)
      return <figure class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <figure class={rootClass(props.theme, seen, "root", values.length > 8 && "many")} ref={root}>
        <figcaption class="head">
          <div class="lead">
            <span class="nd-cap">{title}</span>
            <p class="nd-big value nd-num" part={part("value")}>
              <span class="nd-sr">{`${number(sum)} ${t("total")}`}</span>
              <span aria-hidden="true">{digits(shown)}</span>
              {props.unit === undefined ? null : (
                <span class="nd-unit" aria-hidden="true">
                  {props.unit}
                </span>
              )}
              <span class="note" aria-hidden="true">
                {t("total")}
              </span>
            </p>
          </div>
          {peak < 0 ? null : <p class="best nd-chip">{t("peak", { label: labelOf(peak) })}</p>}
        </figcaption>

        <div class="body">
          <div class="y" aria-hidden="true">
            {[...scale.ticks].reverse().map((tick) => (
              <span key={tick}>{withUnit(formatCompact(locale, tick), props.unit)}</span>
            ))}
          </div>
          <div
            class={cx("plot", on && "on")}
            part={part("plot")}
            role="slider"
            tabIndex={0}
            aria-label={title === "" ? undefined : t("explore", { title })}
            aria-valuemin={0}
            aria-valuemax={values.length - 1}
            aria-valuenow={current}
            aria-valuetext={t("point", {
              label: labelOf(current),
              value: number(values[current] ?? 0),
            })}
            onPointerLeave={() => {
              setOn(false);
            }}
            onFocus={() => {
              setOn(true);
            }}
            onBlur={() => {
              setOn(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setOn(false);
                return;
              }
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                pick(current);
                return;
              }
              const next = steppedIndex(event.key, current, values.length);
              if (next === undefined) return;
              event.preventDefault();
              setAt(next);
              setOn(true);
            }}
          >
            <div class="grid" aria-hidden="true">
              {scale.ticks.map((tick) => (
                <i key={tick} />
              ))}
            </div>
            <div class="bars" aria-hidden="true">
              {values.map((value, index) => {
                const show = () => {
                  setAt(index);
                  setOn(true);
                };
                return (
                  <div
                    key={index}
                    class={cx("col", index === peak && "peak", on && index === current && "on")}
                    style={{
                      "--h": String(barHeight(value, scale.max)),
                      "--i": String(index),
                      "--p": String(
                        values.length < 2 ? 50 : Math.round((index / (values.length - 1)) * 100),
                      ),
                    }}
                    onPointerEnter={show}
                    onPointerDown={show}
                    onClick={() => {
                      pick(index);
                    }}
                  >
                    <span class="nd-tip tip" part={part("tooltip")}>
                      {number(value)}
                    </span>
                    <span class="stem">
                      <span class="bar" part={part("bar")} />
                    </span>
                    <span class="name">{labelOf(index)}</span>
                  </div>
                );
              })}
            </div>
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
