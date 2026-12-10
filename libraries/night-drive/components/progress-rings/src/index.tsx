/**
 * Progress rings (`nd-progress-rings`): up to three goals as concentric rings. On first sight the
 * rings sweep to their values with a spring, one after the other, while the numbers of the legend
 * count up; hovering or focusing a legend row (or a ring) brings its ring forward, dims the others
 * and swaps the big percentage to that goal. A click pins the highlight (so touch has it too).
 *
 * - SVG rings drawn in code, round-capped: the outer one in the accent, the others in strengths
 *   of the ink, and whichever is highlighted takes the accent;
 * - the legend as the text alternative: a list of toggle buttons that read "label: value of
 *   goal, percent";
 * - under `prefers-reduced-motion` the rings are simply at their values.
 */
import { defineTaggorComponent, formatNumber, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { legendStyles, useHighlight } from "../../../shared/highlight";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen, useTween } from "../../../shared/motion";
import { shareOf } from "../../../shared/numbers";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { overall, radius } from "./rings";
import type { Ring } from "./rings";

/** The side of the SVG view box. */
const SIZE = 200;

export default defineTaggorComponent({
  name: "nd-progress-rings",
  tag: "nd-progress-rings",
  title: "Progress rings",
  description:
    "Up to three goals as concentric rings that sweep to their values with a spring; a hovered, focused or pinned legend row brings its ring forward.",
  props: {
    rings: prop.array({
      description: "The goals, outer ring first: a label, where it is and its goal.",
      items: {
        type: "object",
        fields: {
          label: { type: "string", minLength: 1, maxLength: 30 },
          value: { type: "number", min: 0, max: 1000000000 },
          max: { type: "number", min: 0, max: 1000000000 },
        },
        required: ["label", "value", "max"],
      },
      minItems: 1,
      maxItems: 3,
    }),
    heading: prop.string({
      maxLength: 40,
      description: "What the goals are.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    select: {
      description: "The visitor pinned a ring, by a click or Enter on it.",
      detail: {
        type: "object",
        fields: {
          index: { type: "number", min: 0, max: 2 },
          label: { type: "string", maxLength: 60 },
          value: { type: "number", min: -1000000000, max: 1000000000 },
        },
        required: ["index", "label", "value"],
      },
    },
  },
  parts: {
    rings: { description: "The SVG rings." },
    value: { description: "The big percentage." },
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
        grid-template-columns: minmax(0, 220px) minmax(0, 1fr);
        gap: 16px 30px;
        align-items: center;
      }
      .root .s1 {
        --c: color-mix(in oklab, var(--g-ink) 62%, transparent);
      }
      .root .s2 {
        --c: color-mix(in oklab, var(--g-ink) 34%, transparent);
      }
      .root.has .on {
        --c: var(--g-a);
      }
      .art {
        width: 100%;
        max-width: 220px;
        margin-inline: auto;
      }
      .art svg {
        display: block;
        width: 100%;
        height: auto;
        overflow: visible;
        transform: rotate(-90deg);
      }
      .ring {
        cursor: pointer;
        transition: opacity 0.25s linear;
      }
      .root.has .ring {
        opacity: 0.28;
      }
      .root.has .ring.on {
        opacity: 1;
      }
      .track {
        fill: none;
        stroke: var(--g-fill2);
        stroke-width: 15;
        pointer-events: stroke;
      }
      .arc {
        fill: none;
        stroke: var(--c);
        stroke-width: 15;
        stroke-linecap: round;
        stroke-dasharray: var(--len) 100;
        pointer-events: stroke;
        transition:
          stroke-dasharray 1.3s var(--g-spring),
          stroke-width 0.45s var(--g-spring);
        transition-delay: calc(var(--i) * 160ms), 0s;
      }
      .arc.zero {
        opacity: 0;
      }
      .glow {
        fill: none;
        stroke: var(--c);
        stroke-width: 15;
        stroke-linecap: round;
        stroke-dasharray: var(--len) 100;
        filter: blur(7px);
        opacity: 0;
        pointer-events: none;
        transition:
          stroke-dasharray 1.3s var(--g-spring),
          opacity 0.3s linear;
        transition-delay: calc(var(--i) * 160ms), 0s;
      }
      .nd-wait .arc,
      .nd-wait .glow {
        stroke-dasharray: 0 100;
      }
      .nd-wait .arc {
        opacity: 0;
      }
      .ring.on .arc {
        stroke-width: 19;
      }
      .ring.on .glow {
        opacity: 0.5;
      }
      .side {
        display: grid;
        gap: 12px;
        min-width: 0;
      }
      .lead {
        display: grid;
        gap: 4px;
        padding-left: 10px;
      }
      .note {
        max-width: 11em;
        margin-left: 5px;
        overflow: hidden;
        font-size: 13px;
        font-weight: 500;
        letter-spacing: 0;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--g-ink2);
      }
      .nd-legend-row {
        grid-template-columns: 10px minmax(0, 1fr) auto;
        transition:
          background-color 0.2s linear,
          opacity 0.25s linear,
          transform 0.5s var(--g-spring);
        transition-delay: 0s, 0s, calc(var(--i) * 90ms + 200ms);
      }
      .nd-wait .nd-legend-row {
        opacity: 0;
        transform: translateX(-10px);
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
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        color: var(--g-ink2);
      }
      .num b {
        font-weight: 620;
        color: var(--g-ink);
      }
      @container (max-width: 440px) {
        .in {
          grid-template-columns: minmax(0, 1fr);
        }
        .side {
          display: contents;
        }
        .lead {
          order: -1;
          justify-items: center;
          padding-left: 0;
        }
        .value {
          font-size: 40px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);

    const rings: readonly Ring[] = props.rings ?? [];
    const { active, pinned, point, togglePin } = useHighlight(rings.length);
    const focus = active === null ? undefined : rings[active];
    const percentOf = (ring: Ring): number => Math.round(shareOf(ring.value, 0, ring.max) * 100);
    const whole = overall(rings);
    const shown = useTween(seen ? (focus === undefined ? whole : percentOf(focus)) : 0, 700);
    /** 0 to 1 once: every legend number counts up on the same clock. */
    const grown = useTween(seen ? 1 : 0, 1300);
    const number = (value: number, like: number): string =>
      formatNumber(locale, value, { maximumFractionDigits: Number.isInteger(like) ? 0 : 1 });
    const title = givenText(props.heading) ?? "";
    const handlers = (index: number) => ({
      onPointerEnter: () => {
        point(index);
      },
      onPointerLeave: () => {
        point(null);
      },
      onClick: () => {
        const ring = rings[index];
        if (togglePin(index) && ring !== undefined)
          context.emit("select", { index, label: ring.label, value: ring.value });
      },
    });

    // Nothing to show until the page gives its content.
    if (rings.length === 0) return <div class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <div
        class={rootClass(props.theme, seen, "root", active !== null && "has")}
        ref={root}
        role="group"
        aria-label={title === "" ? undefined : title}
      >
        <div class="in">
          <div class="art" aria-hidden="true">
            <svg viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`} part={part("rings")}>
              {rings.map((ring, index) => {
                const share = shareOf(ring.value, 0, ring.max);
                return (
                  <g
                    key={index}
                    class={cx("ring", index > 0 && `s${String(index)}`, index === active && "on")}
                    style={{
                      "--len": String(Math.round(share * 10000) / 100),
                      "--i": String(index),
                    }}
                    {...handlers(index)}
                  >
                    <circle class="track" cx={SIZE / 2} cy={SIZE / 2} r={radius(index)} />
                    <circle
                      class="glow"
                      cx={SIZE / 2}
                      cy={SIZE / 2}
                      r={radius(index)}
                      pathLength={100}
                    />
                    <circle
                      class={cx("arc", share <= 0 && "zero")}
                      cx={SIZE / 2}
                      cy={SIZE / 2}
                      r={radius(index)}
                      pathLength={100}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div class="side">
            <div class="lead" aria-hidden="true">
              <span class="nd-cap">{title}</span>
              <p class="nd-big value nd-num" part={part("value")}>
                {formatNumber(locale, Math.round(shown))}
                <span class="nd-unit">%</span>
                <span class="note">{focus?.label ?? t("overall")}</span>
              </p>
            </div>
            <ul class="nd-legend" part={part("legend")}>
              {rings.map((ring, index) => (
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
                    style={{ "--i": String(index) }}
                    aria-pressed={pinned === index ? "true" : "false"}
                    aria-label={t("row", {
                      label: ring.label,
                      value: number(ring.value, ring.value),
                      max: number(ring.max, ring.max),
                      n: percentOf(ring),
                    })}
                    onFocus={() => {
                      point(index);
                    }}
                    onBlur={() => {
                      point(null);
                    }}
                    {...handlers(index)}
                  >
                    <span class="dot" />
                    <span class="name">{ring.label}</span>
                    <span class="num">
                      <b>{number(ring.value * grown, ring.value)}</b>
                      {` / ${number(ring.max, ring.max)}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p class="nd-sr">{t("summary", { n: whole })}</p>
          </div>
        </div>
      </div>
    );
  },
});
