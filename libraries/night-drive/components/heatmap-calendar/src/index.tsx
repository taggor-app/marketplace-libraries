/**
 * Heatmap calendar (`nd-heatmap-calendar`): a number per day, as a grid of weeks across and
 * weekdays down. On first sight the cells light up in a diagonal wave, each one as strong as its
 * day; the pointer or the arrow keys move a ring that glides from cell to cell with a tooltip of
 * the day's value (under the cell on the top row, so it never covers the months).
 *
 * - intensity as strengths of the one accent, with a "less to more" legend;
 * - a real `role="grid"`: one tab stop, arrow keys between days, every cell named "day: value";
 * - real dates (weekday and month names in the page's language) when `start` says which day the
 *   first value is, else weekdays and week numbers;
 * - under `prefers-reduced-motion` the grid is simply lit.
 */
import { defineTaggorComponent, formatDate, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import {
  DECIMALS_PROP,
  decimalsFor,
  formatFixed,
  UNIT_PROP,
  withUnit,
} from "../../../shared/format";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen, useTween } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { dateOf, DAYS, level, LEVELS, moveDay, visibleDays } from "./heat";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** The weeks shown when the page does not say. */
const DEFAULT_WEEKS = 18;

/** The class of an intensity level: the lowest one is the plain cell and needs none. */
const levelClass = (step: number): string | false => step > 0 && `l${String(step)}`;

export default defineTaggorComponent({
  name: "nd-heatmap-calendar",
  tag: "nd-heatmap-calendar",
  title: "Heatmap calendar",
  description:
    "A calendar heatmap: a grid of weeks by weekdays whose cells light up in a diagonal wave, with a ring and a tooltip that follow the pointer or the arrow keys.",
  props: {
    values: prop.array({
      description: "One number per day, oldest first; the grid shows the last `weeks` weeks.",
      items: { type: "number", min: 0, max: 1000000000 },
      minItems: 1,
      maxItems: 371,
    }),
    weeks: prop.number({
      min: 1,
      max: 53,
      integer: true,
      default: DEFAULT_WEEKS,
      description: "How many weeks the grid shows.",
    }),
    start: prop.date({
      description:
        "The date of the first value, as YYYY-MM-DD: with it the days show real dates and months.",
    }),
    heading: prop.string({
      maxLength: 40,
      description: "What the numbers are.",
    }),
    unit: UNIT_PROP,
    decimals: DECIMALS_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    select: {
      description: "The visitor chose a day: a click on it, or Enter or Space.",
      detail: {
        type: "object",
        fields: {
          index: { type: "number", min: 0, max: 370 },
          label: { type: "string", maxLength: 80 },
          value: { type: "number", min: 0, max: 1000000000 },
        },
        required: ["index", "label", "value"],
      },
    },
  },
  parts: {
    value: { description: "The big number: the total of the days shown." },
    grid: { description: "The grid of days." },
    cell: { description: "Each day." },
    tooltip: { description: "The tooltip of the day under the ring." },
    legend: { description: "The less-to-more legend." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      .root {
        --n: 18;
        --c: 0;
        --r: 0;
        --p: 0;
        --d: 0;
        --m: 0;
        display: grid;
        gap: 16px;
        width: 100%;
        max-width: 600px;
        margin: 0 auto;
        container-type: inline-size;
      }
      .lead {
        display: grid;
        gap: 4px;
      }
      .value {
        flex-wrap: wrap;
        gap: 3px 8px;
      }
      .note {
        font-size: 13px;
        font-weight: 500;
        letter-spacing: 0;
        color: var(--g-ink2);
      }
      .body {
        --gap: 3px;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 6px 10px;
      }
      .months {
        position: relative;
        grid-column: 2;
        height: 16px;
        font-size: 12px;
        font-weight: 500;
        color: var(--g-ink2);
      }
      .months span {
        position: absolute;
        inset: 0 auto auto calc(var(--m) * (100% + var(--gap)) / var(--n));
        white-space: nowrap;
      }
      .days {
        display: flex;
        flex-direction: column;
        justify-content: space-around;
        font-size: 12px;
        font-weight: 500;
        color: var(--g-ink2);
      }
      .days span {
        display: flex;
        align-items: center;
        height: 0;
        white-space: nowrap;
      }
      .grid {
        position: relative;
        display: grid;
        grid-template-columns: repeat(var(--n), minmax(0, 1fr));
        gap: var(--gap);
        touch-action: pan-y;
      }
      .row {
        display: contents;
      }
      .cell {
        aspect-ratio: 1;
        border-radius: 26%;
        background-color: var(--g-fill2);
        transition:
          opacity 0.5s var(--g-out),
          transform 0.7s var(--g-spring);
        transition-delay: calc(var(--d) * 28ms);
      }
      .cell:focus,
      .cell:focus-visible {
        outline: none;
      }
      .cell.none {
        visibility: hidden;
      }
      .nd-wait .cell {
        opacity: 0;
        transform: scale(0.2);
      }
      .root .l1 {
        background-color: color-mix(in oklab, var(--g-a) 26%, var(--g-fill2));
      }
      .root .l2 {
        background-color: color-mix(in oklab, var(--g-a) 50%, var(--g-fill2));
      }
      .root .l3 {
        background-color: color-mix(in oklab, var(--g-a) 76%, var(--g-fill2));
      }
      .root .l4 {
        background-color: var(--g-a);
      }
      .ring {
        position: absolute;
        inset: calc(var(--r) * (100% + var(--gap)) / 7) auto auto
          calc(var(--c) * (100% + var(--gap)) / var(--n));
        width: calc((100% + var(--gap)) / var(--n) - var(--gap));
        aspect-ratio: 1;
        border-radius: 26%;
        outline: 2px solid var(--g-ink);
        outline-offset: 2px;
        opacity: 0;
        pointer-events: none;
        transition:
          inset 0.38s var(--g-spring),
          opacity 0.2s linear;
      }
      .grid.on .ring {
        opacity: 1;
      }
      .tip {
        position: absolute;
        inset: auto auto calc(100% + 12px) calc(var(--p) * 1%);
        display: flex;
        align-items: baseline;
        gap: 6px;
        transform: translateX(calc(var(--p) * -1%));
      }
      .tip.under {
        inset: calc(100% + 12px) auto auto calc(var(--p) * 1%);
      }
      .tip b {
        font-weight: 650;
        font-variant-numeric: tabular-nums;
      }
      .tip span {
        opacity: 0.7;
      }
      .foot {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
        margin: 0;
        font-size: 12px;
        font-weight: 500;
        color: var(--g-ink2);
        transition: opacity 0.6s 0.8s var(--g-out);
      }
      .nd-wait .foot {
        opacity: 0;
      }
      .foot i {
        width: 12px;
        height: 12px;
        border-radius: 26%;
        background-color: var(--g-fill2);
      }
      @container (max-width: 420px) {
        .body {
          --gap: 2px;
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
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const [at, setAt] = useState(-1);
    const [on, setOn] = useState(false);

    const values = props.values ?? [];
    const { first, days, columns } = visibleDays(values, props.weeks);
    const max = Math.max(0, ...days);
    const sum = days.reduce((total, value) => total + value, 0);
    const shown = useTween(seen ? sum : 0);
    const current = at < 0 || at >= days.length ? days.length - 1 : at;
    const decimals = decimalsFor(props.decimals, days);
    const digits = (value: number): string => formatFixed(locale, value, decimals);
    const number = (value: number): string => withUnit(digits(value), props.unit);
    const weekdays = t("days").split(",");
    const weekdayOf = (row: number): string => {
      const date = dateOf(props.start, first + row);
      return date === undefined
        ? (weekdays[row] ?? "")
        : formatDate(locale, date, { weekday: "short" });
    };
    const dayOf = (index: number): string => {
      const date = dateOf(props.start, first + index);
      return date === undefined
        ? t("week", { day: weekdayOf(index % DAYS), n: Math.floor(index / DAYS) + 1 })
        : formatDate(locale, date, { weekday: "short", month: "short", day: "numeric" });
    };
    const choose = (index: number) => {
      context.emit("select", { index, label: dayOf(index), value: days[index] ?? 0 });
    };
    const months = Array.from({ length: columns }, (_, column) => {
      const date = dateOf(props.start, first + column * DAYS);
      const before = dateOf(props.start, first + (column - 1) * DAYS);
      if (date === undefined || (column > 0 && before?.slice(0, 7) === date.slice(0, 7))) return "";
      return formatDate(locale, date, { month: "short" });
    });
    const title = givenText(props.heading) ?? "";
    const column = Math.floor(current / DAYS);

    // Nothing to show until the page gives its series.
    if (values.length === 0)
      return <figure class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <figure
        class={rootClass(props.theme, seen, "root")}
        ref={root}
        style={{
          "--n": String(columns),
          "--c": String(column),
          "--r": String(current % DAYS),
          "--p": String(columns < 2 ? 50 : Math.round((column / (columns - 1)) * 100)),
        }}
      >
        <figcaption class="lead">
          <span class="nd-cap">{title}</span>
          <p class="nd-big value nd-num" part={part("value")}>
            <span class="nd-sr">{number(sum)}</span>
            <span aria-hidden="true">{digits(shown)}</span>
            <span class="note">{t("span", { n: columns, count: columns })}</span>
          </p>
        </figcaption>

        <div class="body">
          {months.every((month) => month === "") ? null : (
            <div class="months" aria-hidden="true">
              {months.map((month, index) =>
                month === "" ? null : (
                  <span key={index} style={{ "--m": String(index) }}>
                    {month}
                  </span>
                ),
              )}
            </div>
          )}
          <div class="days" aria-hidden="true">
            {Array.from({ length: DAYS }, (_, row) => (
              <span key={row}>{row % 2 === 0 ? weekdayOf(row) : ""}</span>
            ))}
          </div>
          <div
            class={cx("grid", on && "on")}
            part={part("grid")}
            role="grid"
            aria-label={title === "" ? undefined : title}
            aria-describedby="hint"
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              if (box.width <= 0 || box.height <= 0) return;
              const across = Math.floor(((event.clientX - box.left) / box.width) * columns);
              const down = Math.floor(((event.clientY - box.top) / box.height) * DAYS);
              const index =
                Math.min(columns - 1, Math.max(0, across)) * DAYS +
                Math.min(DAYS - 1, Math.max(0, down));
              if (index >= days.length) return;
              setAt(index);
              setOn(true);
            }}
            onPointerLeave={() => {
              setOn(false);
            }}
            onFocusIn={() => {
              setOn(true);
            }}
            onFocusOut={() => {
              setOn(false);
            }}
            onClick={() => {
              if (on) choose(current);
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
              const next = moveDay(current, event.key, days.length);
              if (next === undefined) return;
              event.preventDefault();
              setAt(next);
              setOn(true);
              event.currentTarget
                .querySelector<HTMLElement>(`[data-at="${String(next)}"]`)
                ?.focus();
            }}
          >
            {Array.from({ length: DAYS }, (_, row) => (
              <div class="row" role="row" key={row}>
                {Array.from({ length: columns }, (__, week) => {
                  const index = week * DAYS + row;
                  const value = days[index];
                  if (value === undefined)
                    return <span class="cell none" role="gridcell" key={index} />;
                  return (
                    <span
                      key={index}
                      class={cx("cell", levelClass(level(value, max)))}
                      part={part("cell")}
                      role="gridcell"
                      tabIndex={index === current ? 0 : -1}
                      data-at={index}
                      aria-label={t("cell", { day: dayOf(index), value: number(value) })}
                      style={{ "--d": String(week + row) }}
                    />
                  );
                })}
              </div>
            ))}
            <span class="ring" aria-hidden="true">
              <span
                class={cx("nd-tip", "tip", current % DAYS === 0 && "under")}
                part={part("tooltip")}
              >
                <b>{number(days[current] ?? 0)}</b>
                <span>{dayOf(current)}</span>
              </span>
            </span>
          </div>
        </div>

        <p class="nd-sr" id="hint">
          {t("hint")}
        </p>
        <p class="foot" part={part("legend")} aria-hidden="true">
          {t("less")}
          {Array.from({ length: LEVELS + 1 }, (_, step) => (
            <i key={step} class={cx(levelClass(step))} />
          ))}
          {t("more")}
        </p>
      </figure>
    );
  },
});
