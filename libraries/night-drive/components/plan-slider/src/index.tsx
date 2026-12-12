/**
 * Plan slider (`nd-plan-slider`): a usage slider with one stop per tier. As it moves the price
 * rolls digit by digit, the plan name swaps with a short slide and the list of what is included
 * updates, each new item with a check that draws itself.
 *
 * - the slider reads each tier as one sentence to a screen reader ("Growth: up to 50,000 visits,
 *   $29 per month");
 * - tiers, prices and features by props, so the page decides every figure; the defaults are
 *   placeholders in the site's language;
 * - built from other Night Drive components: `nd-range-slider` (the track), `nd-price-tag` and
 *   `nd-check-list`.
 */
import { defineTaggorComponent, formatNumber, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { formatCompact } from "../../../shared/format";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { clampIndex } from "../../../shared/numbers";
import { CURRENCY_PROP, formatPrice } from "../../../shared/price";
import { useOwnedState } from "../../../shared/state";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { position, startIndex } from "./tiers";
import type { Tier } from "./tiers";

export default defineTaggorComponent({
  name: "nd-plan-slider",
  tag: "nd-plan-slider",
  title: "Plan slider",
  description:
    "A usage slider with one stop per tier: the price rolls, the plan name slides and the included features redraw their checks as it moves.",
  props: {
    tiers: prop.array({
      description:
        "The tiers, from the smallest: upTo is the usage covered, price is per month, features is a list of short lines.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          name: { type: "string", minLength: 1, maxLength: 30 },
          upTo: { type: "number", min: 0, max: 1000000000000 },
          price: { type: "number", min: 0, max: 1000000 },
          features: {
            type: "array",
            items: { type: "string", minLength: 1, maxLength: 120 },
            maxItems: 6,
          },
        },
        required: ["id", "name", "upTo", "price"],
      },
      minItems: 2,
      maxItems: 6,
    }),
    currency: CURRENCY_PROP,
    unit: prop.string({
      maxLength: 24,
      description: "What the slider counts, in the plural, like visits or contacts.",
    }),
    selected: prop.string({
      maxLength: 40,
      description: "The id of the tier the slider is on; the visitor moves it from there.",
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor moved the slider to another tier.",
      detail: {
        type: "object",
        fields: {
          selected: { type: "string", maxLength: 40 },
          price: { type: "number", min: 0, max: 1000000 },
        },
        required: ["selected", "price"],
      },
    },
  },
  parts: {
    name: { description: "The name of the tier." },
    price: { description: "The price." },
    slider: { description: "The slider." },
    features: { description: "The list of what is included." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      .root {
        --nd-rise: 14px;
        display: grid;
        gap: 20px;
        width: 100%;
        max-width: 500px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 10px 16px;
      }
      .plan {
        display: grid;
        gap: 4px;
        min-width: 0;
      }
      .name {
        margin: 0;
        overflow: hidden;
        font-size: 20px;
        font-weight: 650;
        line-height: 1.25;
        letter-spacing: -0.02em;
      }
      .name span,
      .up span {
        display: inline-block;
        animation: in 0.5s var(--g-spring);
      }
      .up {
        margin: 0;
        font-size: 13px;
        font-weight: 550;
        color: var(--g-ink2);
      }
      /* The marks sit under the stops of the slider: its track starts and ends 24px in. */
      .marks {
        position: relative;
        height: 18px;
        margin: -14px 24px 0;
        padding: 0;
        list-style: none;
        font-size: 12px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--g-ink2);
      }
      .marks li {
        position: absolute;
        inset-inline-start: calc(var(--at) * 100%);
        display: grid;
        justify-content: center;
        width: 0;
        white-space: nowrap;
        transition:
          color 0.25s linear,
          transform 0.5s var(--g-spring);
      }
      .marks li.on {
        color: var(--g-a-text);
        transform: translateY(2px) scale(1.12);
      }
      nd-range-slider {
        --nd-delay: 0.1s;
      }
      .marks {
        --nd-delay: 0.16s;
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(8px);
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);

    const tiers: readonly Tier[] = props.tiers ?? [];
    // The page owns the starting tier: a new `selected` moves the slider.
    const [at, setAt] = useOwnedState(startIndex(tiers, props.selected));
    const index = clampIndex(at, tiers.length);
    const tier = tiers[index];
    const unit = givenText(props.unit) ?? "";
    const price = tier === undefined ? "" : formatPrice(locale, tier.price, props.currency);
    const usage = tier === undefined ? "" : formatNumber(locale, tier.upTo);
    const short = (value: number) => formatCompact(locale, value);
    const features = tier?.features ?? [];

    return (
      <section
        class={rootClass(props.theme, seen, "root", "nd-tile")}
        ref={root}
        aria-label={t("plan")}
      >
        {tier === undefined ? null : (
          <div class="head nd-rise">
            <div class="plan">
              <Heading level={props.level} class="name" part={part("name")}>
                <span key={tier.id}>{tier.name}</span>
              </Heading>
              <p class="up">
                <span key={tier.id}>{t("upTo", { n: usage, unit })}</span>
              </p>
            </div>
            <nd-price-tag
              exportparts={EXPORT_PARTS["nd-price-tag"]}
              part={part("price")}
              amount={tier.price}
              currency={props.currency}
              per={t("perMonth")}
              size="xl"
              label={t("price", { price })}
              locale={locale}
            >
              {price}
            </nd-price-tag>
          </div>
        )}

        <nd-range-slider
          exportparts={EXPORT_PARTS["nd-range-slider"]}
          class="nd-rise"
          part={part("slider")}
          bare
          min={0}
          max={Math.max(1, tiers.length - 1)}
          step={1}
          value={index}
          disabled={tier === undefined}
          label={t("usage", { unit })}
          valueText={
            tier === undefined ? undefined : t("value", { name: tier.name, n: usage, unit, price })
          }
          locale={locale}
          {...on<{ value: number }>("nd-range-slider:change", ({ value }) => {
            const next = clampIndex(value, tiers.length);
            const chosen = tiers[next];
            if (next === index || chosen === undefined) return;
            setAt(next);
            emit("change", { selected: chosen.id, price: chosen.price });
          })}
        />
        <ol class="marks nd-rise" aria-hidden="true">
          {tiers.map((stop, at) => (
            <li
              key={stop.id}
              class={cx(at === index && "on")}
              style={{ "--at": String(position(at, tiers.length)) }}
            >
              {short(stop.upTo)}
            </li>
          ))}
        </ol>

        <nd-check-list
          exportparts={EXPORT_PARTS["nd-check-list"]}
          part={part("features")}
          items={features}
          columns={2}
          label={t("includes")}
          locale={locale}
        >
          {features.join(" · ")}
        </nd-check-list>
      </section>
    );
  },
});
