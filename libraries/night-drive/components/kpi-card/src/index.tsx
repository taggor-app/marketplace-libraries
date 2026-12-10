/**
 * KPI card (`nd-kpi-card`): one metric on a tile. The hero number rolls digit by digit, a chip
 * shows the change and a sparkline draws itself on first sight; a small period switch morphs the
 * sparkline into the new period's shape while the number rolls to that period's value.
 *
 * - the number and the change in text for a screen reader; the sparkline is named by one sentence
 *   (first, last, lowest, highest) and the pointer or the arrow keys show each point with its label;
 * - under `prefers-reduced-motion` the card is simply at its values;
 * - built from other Night Drive components: `nd-segmented-control` (the period switch),
 *   `nd-delta-chip` (the change) and `nd-sparkline`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css } from "../../../shared/css";
import { on } from "../../../shared/events";
import {
  DECIMALS_PROP,
  decimalsFor,
  formatFixed,
  formatPercent,
  UNIT_PROP,
  withUnit,
} from "../../../shared/format";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { Roll, rollStyles } from "../../../shared/roll";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import type { Period } from "./periods";

export default defineTaggorComponent({
  name: "nd-kpi-card",
  tag: "nd-kpi-card",
  title: "KPI card",
  description:
    "A metric tile: a number that rolls, a change chip and a sparkline that draws; a period switch morphs the sparkline and rolls the number to that period's value.",
  props: {
    label: prop.string({ maxLength: 40, description: "What the number is." }),
    periods: prop.array({
      description:
        "The periods of the switch: the number, its change in percent against the period before (0 hides the chip), the points of the sparkline and the label of each point.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 20 },
          label: { type: "string", minLength: 1, maxLength: 12 },
          value: { type: "number", min: -1000000000, max: 1000000000 },
          delta: { type: "number", min: -100000, max: 100000 },
          points: {
            type: "array",
            items: { type: "number", min: -1000000000, max: 1000000000 },
            maxItems: 60,
          },
          labels: {
            type: "array",
            items: { type: "string", maxLength: 12 },
            maxItems: 60,
          },
        },
        required: ["id", "label", "value"],
      },
      minItems: 1,
      maxItems: 4,
    }),
    unit: UNIT_PROP,
    decimals: DECIMALS_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor moved the period switch.",
      detail: {
        type: "object",
        fields: { selected: { type: "string", maxLength: 20 } },
        required: ["selected"],
      },
    },
  },
  parts: {
    value: { description: "The big number." },
    chip: { description: "The change chip." },
    switch: { description: "The period switch." },
    spark: { description: "The sparkline." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    rollStyles,
    css`
      .root {
        --n: 3;
        display: grid;
        gap: 14px;
        width: 100%;
        max-width: 380px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 42px;
      }
      nd-segmented-control {
        flex: none;
        width: calc(var(--n) * 54px);
      }
      nd-sparkline {
        margin-block: 6px 4px;
      }
      .value {
        gap: 4px;
      }
      .foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
        min-height: 24px;
        margin: -4px 0 0;
        font-size: 13px;
        color: var(--g-ink2);
        transition:
          opacity 0.5s 0.5s var(--g-out),
          transform 0.7s 0.5s var(--g-spring);
      }
      .nd-wait .foot {
        opacity: 0;
        transform: translateY(8px);
      }
      @container (max-width: 300px) {
        .value {
          font-size: 40px;
        }
        nd-segmented-control {
          width: calc(var(--n) * 44px);
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const [at, setAt] = useState(0);

    const periods: readonly Period[] = props.periods ?? [];
    const current = Math.min(at, periods.length - 1);
    const period = periods[current] ?? { id: "", label: "", value: 0 };
    const points = period.points ?? [];
    const delta = period.delta ?? 0;
    const decimals = decimalsFor(
      props.decimals,
      periods.map((item) => item.value),
    );
    const number = (value: number): string => formatFixed(locale, value, decimals);
    const text = number(period.value);
    const label = givenText(props.label) ?? "";
    const choose = (index: number) => {
      if (index === current || index < 0) return;
      setAt(index);
      emit("change", { selected: periods[index]?.id ?? "" });
    };

    // Nothing to show until the page gives its content.
    if (periods.length === 0)
      return <section class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <section
        class={rootClass(props.theme, seen, "root", "nd-tile")}
        ref={root}
        aria-label={label}
        style={{
          "--n": String(periods.length),
        }}
      >
        <div class="top">
          <span class="nd-cap" aria-hidden="true">
            {label}
          </span>
          {periods.length < 2 ? null : (
            <nd-segmented-control
              exportparts={EXPORT_PARTS["nd-segmented-control"]}
              part={part("switch")}
              size="sm"
              texts={{ label: t("period") }}
              selected={period.id}
              options={periods.map((option) => ({ id: option.id, label: option.label }))}
              locale={locale}
              {...on<{ selected: string }>("nd-segmented-control:change", ({ selected }) => {
                choose(periods.findIndex((option) => option.id === selected));
              })}
            />
          )}
        </div>

        <p class="nd-big value nd-num" part={part("value")} aria-live="polite">
          <span class="nd-sr">{withUnit(text, props.unit)}</span>
          <Roll text={seen ? text : text.replace(/\d/g, "0")} />
          {props.unit === undefined ? null : (
            <span class="nd-unit" aria-hidden="true">
              {props.unit}
            </span>
          )}
        </p>

        <p class="foot">
          {delta === 0 ? null : (
            <nd-delta-chip
              exportparts={EXPORT_PARTS["nd-delta-chip"]}
              part={part("chip")}
              delta={delta}
              locale={locale}
            >
              {formatPercent(locale, delta, 1)}
            </nd-delta-chip>
          )}
          {delta === 0 ? null : <span>{t("versus")}</span>}
        </p>

        {points.length < 2 ? null : (
          <nd-sparkline
            exportparts={EXPORT_PARTS["nd-sparkline"]}
            part={part("spark")}
            points={points}
            labels={period.labels}
            locale={locale}
          />
        )}
      </section>
    );
  },
});
