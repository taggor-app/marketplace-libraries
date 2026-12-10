/**
 * Donut chart (`nd-donut-chart`): the parts of a whole. On first sight the segments sweep in one
 * after the other while the total counts up in the center; hovering or focusing a segment or its
 * legend row thickens it, dims the others and swaps the center to that segment's value and share.
 * A click pins the highlight (so touch has it too).
 *
 * - an SVG ring drawn in code, with round-capped arcs: the first in the accent, the others in
 *   strengths of the ink, and whichever is highlighted takes the accent;
 * - the legend as the text alternative: a list of toggle buttons that read "label: value,
 *   share";
 * - under `prefers-reduced-motion` the ring is simply drawn.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import {
  DECIMALS_PROP,
  decimalsFor,
  formatFixed,
  formatPercent,
  UNIT_PROP,
  withUnit,
} from "../../../shared/format";
import { legendStyles, useHighlight } from "../../../shared/highlight";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen, useTween } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { arcs, share, total } from "./donut";
import type { Segment } from "./donut";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** The ring's geometry, in the units of the SVG view box. */
const SIZE = 200;
const RADIUS = 80;
const STROKE = 18;
/** The gap between two arcs in ring units: both round caps plus a sliver of air. */
const GAP = (STROKE / (2 * Math.PI * RADIUS)) * 100 + 1.3;

export default defineTaggorComponent({
  name: "nd-donut-chart",
  tag: "nd-donut-chart",
  title: "Donut chart",
  description:
    "A donut chart of the parts of a whole: segments sweep in while the total counts up, and a hovered, focused or pinned segment shows its value and share in the center.",
  props: {
    segments: prop.array({
      description: "The parts, largest first reads best: a label and a value each.",
      items: {
        type: "object",
        fields: {
          label: { type: "string", minLength: 1, maxLength: 30 },
          value: { type: "number", min: 0, max: 1000000000 },
        },
        required: ["label", "value"],
      },
      minItems: 1,
      maxItems: 6,
    }),
    heading: prop.string({
      maxLength: 40,
      description: "What the whole is.",
    }),
    unit: UNIT_PROP,
    decimals: DECIMALS_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    select: {
      description: "The visitor pinned a segment with a click (or Enter or Space on its row).",
      detail: {
        type: "object",
        fields: {
          index: { type: "number", min: 0, max: 5 },
          label: { type: "string", maxLength: 30 },
          value: { type: "number", min: 0, max: 1000000000 },
        },
        required: ["index", "label", "value"],
      },
    },
  },
  parts: {
    ring: { description: "The SVG ring." },
    value: { description: "The big number in the center." },
    legend: { description: "The legend list." },
    row: { description: "Each legend row." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    legendStyles,
    css`
      .root {
        --c: var(--g-a);
        --len: 0;
        --i: 0;
        width: 100%;
        max-width: 540px;
        margin: 0 auto;
        container-type: inline-size;
      }
      .in {
        display: grid;
        grid-template-columns: minmax(0, 230px) minmax(0, 1fr);
        gap: 16px 30px;
        align-items: center;
      }
      .root .s1 {
        --c: color-mix(in oklab, var(--g-ink) 62%, transparent);
      }
      .root .s2 {
        --c: color-mix(in oklab, var(--g-ink) 44%, transparent);
      }
      .root .s3 {
        --c: color-mix(in oklab, var(--g-ink) 30%, transparent);
      }
      .root .s4 {
        --c: color-mix(in oklab, var(--g-ink) 20%, transparent);
      }
      .root .s5 {
        --c: color-mix(in oklab, var(--g-ink) 12%, transparent);
      }
      .root.has .on {
        --c: var(--g-a);
      }
      .side {
        display: grid;
        gap: 10px;
        min-width: 0;
      }
      .head {
        margin: 0 0 0 10px;
      }
      .ring {
        position: relative;
        width: 100%;
        max-width: 230px;
        margin-inline: auto;
      }
      .ring svg {
        display: block;
        width: 100%;
        height: auto;
        overflow: visible;
        transform: rotate(-90deg);
      }
      .track {
        fill: none;
        stroke: var(--g-fill);
        stroke-width: 18;
      }
      .arc {
        fill: none;
        stroke: var(--c);
        stroke-width: 18;
        stroke-linecap: round;
        stroke-dasharray: var(--len) 100;
        pointer-events: stroke;
        cursor: pointer;
        transition:
          stroke-dasharray 1s var(--g-out),
          opacity 0.25s linear,
          stroke-width 0.45s var(--g-spring);
        transition-delay: calc(var(--i) * 130ms), 0s, 0s;
      }
      .nd-wait .arc {
        stroke-dasharray: 0 100;
        opacity: 0;
        transition-delay: calc(var(--i) * 130ms);
      }
      .root.has .arc {
        opacity: 0.3;
      }
      .root.has .arc.on {
        opacity: 1;
        stroke-width: 25;
      }
      .center {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 3px;
        text-align: center;
        pointer-events: none;
      }
      .label {
        max-width: 9.5em;
        overflow: hidden;
        font-size: 13px;
        font-weight: 550;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--g-ink2);
      }
      .value {
        display: flex;
        align-items: baseline;
        gap: 3px;
        font-size: clamp(34px, 20cqw, 46px);
        line-height: 1;
      }
      .unit {
        --g-unit: 0.36em;
      }
      .share {
        margin-top: 3px;
        font-size: 12px;
        font-weight: 600;
        color: var(--g-ink2);
        transition: opacity 0.5s 0.9s var(--g-out);
      }
      .nd-wait .share {
        opacity: 0;
      }
      .nd-legend-row {
        grid-template-columns: 10px minmax(0, 1fr) auto 3em;
      }
      .dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: var(--c);
        transition: transform 0.45s var(--g-spring);
      }
      .row.on .dot {
        transform: scale(1.35);
      }
      .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .num {
        font-weight: 620;
        font-variant-numeric: tabular-nums;
      }
      .pct {
        font-size: 13px;
        font-variant-numeric: tabular-nums;
        text-align: end;
        color: var(--g-ink2);
      }
      @container (max-width: 440px) {
        .in {
          grid-template-columns: minmax(0, 1fr);
        }
        .side {
          display: contents;
        }
        .head {
          order: -1;
          margin-left: 0;
          text-align: center;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);

    const segments: readonly Segment[] = props.segments ?? [];
    const unit = props.unit ?? "";
    const sum = total(segments);
    const { active, pinned, point, togglePin } = useHighlight(segments.length);
    const focus = active === null ? undefined : segments[active];
    const decimals = decimalsFor(
      props.decimals,
      segments.map((segment) => segment.value),
    );
    const digits = (value: number): string => formatFixed(locale, value, decimals);
    const number = (value: number): string => withUnit(digits(value), unit);
    const shown = useTween(seen ? (focus?.value ?? sum) : 0, 700);
    const rings = arcs(segments, GAP);
    const title = givenText(props.heading) ?? "";
    const pin = (index: number, segment: Segment) => {
      if (togglePin(index)) emit("select", { index, label: segment.label, value: segment.value });
    };

    // Nothing to show until the page gives its content.
    if (segments.length === 0)
      return <div class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <div
        class={rootClass(props.theme, seen, "root", active !== null && "has")}
        ref={root}
        role="group"
        aria-label={title === "" ? undefined : title}
      >
        <div class="in">
          <div class="ring" aria-hidden="true">
            <svg viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`} part={part("ring")}>
              <circle class="track" cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} />
              {segments.map((segment, index) => (
                <circle
                  key={index}
                  class={cx("arc", index > 0 && `s${String(index)}`, index === active && "on")}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={RADIUS}
                  pathLength={100}
                  stroke-dashoffset={-(rings[index]?.start ?? 0)}
                  style={{ "--len": String(rings[index]?.length ?? 0), "--i": String(index) }}
                  onPointerEnter={() => {
                    point(index);
                  }}
                  onPointerLeave={() => {
                    point(null);
                  }}
                  onClick={() => {
                    pin(index, segment);
                  }}
                />
              ))}
            </svg>
            <div class="center">
              <span class="label">{focus?.label ?? t("total")}</span>
              <span class="value nd-num" part={part("value")}>
                {digits(shown)}
                {unit === "" ? null : <span class="nd-unit unit">{unit}</span>}
              </span>
              <span class="share">
                {focus === undefined
                  ? t("parts", { n: segments.length, count: segments.length })
                  : t("ofTotal", { n: share(focus.value, sum) })}
              </span>
            </div>
          </div>
          <div class="side">
            <p class="head nd-title" aria-hidden="true">
              {title}
            </p>
            <ul class="nd-legend" part={part("legend")}>
              {segments.map((segment, index) => {
                const percent = share(segment.value, sum);
                return (
                  <li key={index}>
                    <button
                      type="button"
                      class={cx(
                        "nd-legend-row",
                        "row",
                        index > 0 && `s${String(index)}`,
                        index === active && "on",
                      )}
                      part={part("row")}
                      aria-pressed={pinned === index ? "true" : "false"}
                      aria-label={t("row", {
                        label: segment.label,
                        value: number(segment.value),
                        n: percent,
                      })}
                      onPointerEnter={() => {
                        point(index);
                      }}
                      onPointerLeave={() => {
                        point(null);
                      }}
                      onFocus={() => {
                        point(index);
                      }}
                      onBlur={() => {
                        point(null);
                      }}
                      onClick={() => {
                        pin(index, segment);
                      }}
                    >
                      <span class="dot" />
                      <span class="name">{segment.label}</span>
                      <span class="num">{digits(segment.value)}</span>
                      <span class="pct">{formatPercent(locale, percent)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p class="nd-sr">{`${t("total")}: ${number(sum)}`}</p>
          </div>
        </div>
      </div>
    );
  },
});
