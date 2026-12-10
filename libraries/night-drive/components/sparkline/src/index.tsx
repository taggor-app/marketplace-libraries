/**
 * Sparkline (`nd-sparkline`): the shape of a series in one small line, with no axes.
 *
 * - the line draws itself from left to right on first sight, the area under it fades up and the
 *   last point lands with a spring;
 * - new `points` bend the line into the new shape instead of swapping it: every series is
 *   resampled to the same number of points;
 * - the pointer (or the arrow keys) scrubs a hairline whose dot snaps from point to point while a
 *   small tooltip shows the value and its label, as on `nd-line-chart`;
 * - a `role="slider"` over the points to a screen reader, named by one sentence (first, last,
 *   lowest and highest, or the `label` of the page), which reads each point as "label: value";
 * - fills the width and the height its element is given (76px tall by default).
 */
import { defineTaggorComponent, formatNumber, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { nearestIndex } from "../../../shared/charts";
import { css, cx } from "../../../shared/css";
import { steppedIndex } from "../../../shared/keys";
import { textsProp, useTexts } from "../../../shared/wording";
import { prefersReducedMotion, useSeen } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { blend, heightAt, resample, sparkPath, toHeights } from "./spark";

/** How long the sparkline takes to bend into another period's shape. */
const MORPH_MS = 750;

/**
 * A line that bends to its target shape (ease-out, on animation frames) instead of jumping.
 *
 * @param target - The heights to reach, one per sample.
 * @returns The current heights: `target` at once under reduced motion or without
 * `requestAnimationFrame`.
 */
const useMorph = (target: readonly number[]): readonly number[] => {
  const [heights, setHeights] = useState(target);
  const from = useRef(target);
  const key = target.join(" ");
  useEffect(() => {
    const start = from.current;
    if (start.join(" ") === key) return;
    if (typeof requestAnimationFrame !== "function" || prefersReducedMotion()) {
      from.current = target;
      setHeights(target);
      return;
    }
    let frame = 0;
    let began = 0;
    const tick = (now: number) => {
      if (began === 0) began = now;
      const progress = Math.min(1, (now - began) / MORPH_MS);
      const next = blend(start, target, 1 - (1 - progress) ** 4);
      from.current = next;
      setHeights(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
    // `key` stands for `target`: a new array with the same numbers must not restart the morph.
  }, [key]);
  return heights;
};

export default defineTaggorComponent({
  name: "nd-sparkline",
  tag: "nd-sparkline",
  title: "Sparkline",
  description:
    "The shape of a series in one small line: it draws itself on first sight, bends into the new shape when the series changes, and the pointer or the arrow keys show each point.",
  props: {
    points: prop.array({
      description: "The series, oldest first; at least two numbers.",
      items: { type: "number", min: -1000000000, max: 1000000000 },
      maxItems: 60,
      default: [],
    }),
    labels: prop.array({
      description:
        "The label of each point, in the same order (a day, a date); shown with its value.",
      items: { type: "string", maxLength: 12 },
      maxItems: 60,
    }),
    label: prop.string({
      maxLength: 200,
      description:
        "What a screen reader reads; by default a sentence with first, last, lowest and highest.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    line: { description: "The line." },
    tooltip: { description: "The tooltip of the point under the pointer or the keys." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      :host {
        height: 76px;
      }
      .root {
        --y: 50;
        position: relative;
        height: 100%;
        margin-inline-end: 6px;
        border-radius: 4px;
        cursor: crosshair;
        touch-action: pan-y;
      }
      .root:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 4px;
      }
      .root svg {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      .area {
        fill: url(#fade);
        transition: opacity 0.9s 0.5s var(--g-out);
      }
      .root.nd-wait .area {
        opacity: 0;
      }
      .stop-a {
        stop-color: var(--g-a);
        stop-opacity: 0.28;
      }
      .stop-b {
        stop-color: var(--g-a);
        stop-opacity: 0;
      }
      .draw {
        position: absolute;
        inset: 0;
        clip-path: inset(-12px -12px -12px -12px);
        filter: drop-shadow(0 6px 8px var(--g-a-glow));
        transition: clip-path 1.2s var(--g-out);
      }
      .root.nd-wait .draw {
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
        inset: calc(var(--y) * 1%) auto auto 100%;
        width: 0;
        height: 0;
        transition: transform 0.6s 1s var(--g-spring);
      }
      .root.nd-wait .end {
        transform: scale(0);
      }
      .end::before {
        content: "";
        position: absolute;
        inset: -5px;
        border-radius: 50%;
        background-color: var(--g-raise);
        box-shadow: inset 0 0 0 3px var(--g-a);
      }
      .cursor {
        --x: 100;
        --at: 50;
        position: absolute;
        inset: 0;
        opacity: 0;
        pointer-events: none;
        transform: translateX(calc(var(--x) * 1%));
        transition:
          opacity 0.2s linear,
          transform 0.42s var(--g-spring);
      }
      .root.on .cursor {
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
        transform: translateY(calc(var(--at) * 1%));
        transition: transform 0.42s var(--g-spring);
      }
      .dot {
        position: absolute;
        inset: -6px auto auto -6px;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background-color: var(--g-raise);
        box-shadow:
          inset 0 0 0 3px var(--g-a),
          0 0 0 5px var(--g-a-soft);
      }
      .tip {
        position: absolute;
        inset: 0 auto auto 0;
        display: flex;
        align-items: baseline;
        gap: 6px;
        transform: translate(calc(var(--x) * -1%), calc(-100% - 14px));
        transition: transform 0.42s var(--g-spring);
      }
      .tip.under {
        transform: translate(calc(var(--x) * -1%), 14px);
      }
      .tip b {
        font-weight: 650;
        font-variant-numeric: tabular-nums;
      }
      .tip span {
        opacity: 0.7;
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const points = props.points.filter((point) => Number.isFinite(point));
    const heights = useMorph(toHeights(resample(points)));
    const line = points.length < 2 ? "" : sparkPath(heights);
    const number = (value: number): string => formatNumber(locale, value);
    const lastIndex = points.length - 1;
    // The point shown: the last one until the pointer or the keys pick another.
    const [at, setAt] = useState<number | undefined>(undefined);
    const [on, setOn] = useState(false);
    const current = Math.max(0, Math.min(at ?? lastIndex, lastIndex));
    const x = lastIndex > 0 ? (current / lastIndex) * 100 : 100;
    const y = heightAt(heights, x / 100);
    const labelOf = (index: number): string | undefined => props.labels?.[index];
    const valueText = (index: number): string => {
      const value = number(points[index] ?? 0);
      const name = labelOf(index);
      return name === undefined ? value : t("point", { label: name, value });
    };
    const scrub = (event: PointerEvent) => {
      const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
      if (box.width <= 0) return;
      setAt(nearestIndex((event.clientX - box.left) / box.width, points.length));
      setOn(true);
    };
    const label =
      props.label ??
      (points.length < 2
        ? undefined
        : t("trend", {
            first: number(points[0] ?? 0),
            last: number(points[points.length - 1] ?? 0),
            low: number(Math.min(...points)),
            high: number(Math.max(...points)),
          }));

    return (
      <div
        class={rootClass(props.theme, seen, "root", on && "on")}
        ref={root}
        role={line === "" ? "img" : "slider"}
        tabIndex={line === "" ? undefined : 0}
        aria-label={label}
        aria-valuemin={line === "" ? undefined : 0}
        aria-valuemax={line === "" ? undefined : lastIndex}
        aria-valuenow={line === "" ? undefined : current}
        aria-valuetext={line === "" ? undefined : valueText(current)}
        style={{ "--y": String(heights[heights.length - 1] ?? 50) }}
        onPointerMove={line === "" ? undefined : scrub}
        onPointerDown={line === "" ? undefined : scrub}
        onPointerLeave={() => {
          setOn(false);
        }}
        onFocus={() => {
          setOn(line !== "");
        }}
        onBlur={() => {
          setOn(false);
        }}
        onKeyDown={(event) => {
          if (line === "") return;
          if (event.key === "Escape") {
            setOn(false);
            return;
          }
          const next = steppedIndex(event.key, current, points.length, {
            page: Math.max(1, Math.round(points.length / 10)),
          });
          if (next === undefined) return;
          event.preventDefault();
          setAt(next);
          setOn(true);
        }}
      >
        {line === "" ? null : (
          <>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" class="stop-a" />
                  <stop offset="1" class="stop-b" />
                </linearGradient>
              </defs>
              <path class="area" d={`${line}L100 118L0 118Z`} />
            </svg>
            <div class="draw" aria-hidden="true">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                <path class="line" part={context.part("line")} d={line} />
              </svg>
            </div>
            <span class="end" aria-hidden="true" />
            <div class="cursor" aria-hidden="true" style={{ "--x": String(x), "--at": String(y) }}>
              <span class="hair" />
              <div class="ride">
                <span class="dot" />
                <span class={cx("nd-tip", "tip", y < 30 && "under")} part={context.part("tooltip")}>
                  <b>{number(points[current] ?? 0)}</b>
                  {labelOf(current) === undefined ? null : <span>{labelOf(current)}</span>}
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    );
  },
});
