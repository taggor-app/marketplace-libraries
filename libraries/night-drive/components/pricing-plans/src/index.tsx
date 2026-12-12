/**
 * Pricing plans (`nd-pricing-plans`): plan cards under a monthly and yearly switch.
 *
 * - the switch is a real radio group whose thumb glides with a spring, and it advertises the
 *   best yearly saving;
 * - prices roll digit by digit when the period changes;
 * - the featured plan is ringed by a light that sweeps once on first sight;
 * - cards and their checks come in one after the other;
 * - plans, prices and features come from props, so the page decides every figure; the defaults
 *   are placeholders in the site's language;
 * - built from other Night Drive components: `nd-segmented-control` and one `nd-plan-card` per
 *   plan (which draws `nd-price-tag`, `nd-check-list` and `nd-button`).
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css } from "../../../shared/css";
import { on } from "../../../shared/events";
import { textsProp, useTexts } from "../../../shared/wording";
import { CURRENCY_PROP } from "../../../shared/price";
import { useOwnedState } from "../../../shared/state";
import { levelProp } from "../../../shared/heading";
import { LINK_FIELD } from "../../../shared/picture";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { yearlySaving, PERIODS, priceOf } from "./plans";
import type { Period, Plan } from "./plans";

const isPeriod = (value: string): value is Period => (PERIODS as readonly string[]).includes(value);

export default defineTaggorComponent({
  name: "nd-pricing-plans",
  tag: "nd-pricing-plans",
  title: "Pricing plans",
  description:
    "Plan cards under a monthly and yearly switch: prices roll digit by digit and the featured plan is ringed by a moving light.",
  props: {
    plans: prop.array({
      description:
        "The plans, up to four. monthly and yearly are both prices per month; features is a list of short lines.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          name: { type: "string", minLength: 1, maxLength: 30 },
          blurb: { type: "string", maxLength: 60 },
          monthly: { type: "number", min: 0, max: 100000 },
          yearly: { type: "number", min: 0, max: 100000 },
          features: {
            type: "array",
            items: { type: "string", minLength: 1, maxLength: 120 },
            maxItems: 8,
          },
          featured: { type: "boolean" },
          link: LINK_FIELD,
        },
        required: ["id", "name", "monthly", "yearly"],
      },
      minItems: 1,
      maxItems: 4,
    }),
    currency: CURRENCY_PROP,
    selected: prop.enum({
      values: [...PERIODS],
      default: "yearly",
      description: "The period the switch starts on.",
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor moved the switch to another period.",
      detail: {
        type: "object",
        fields: { selected: { type: "enum", values: [...PERIODS] } },
        required: ["selected"],
      },
    },
    select: {
      description: "The visitor chose a plan.",
      detail: {
        type: "object",
        fields: {
          plan: { type: "string", maxLength: 40 },
          period: { type: "enum", values: [...PERIODS] },
        },
        required: ["plan", "period"],
      },
    },
  },
  parts: {
    switch: { description: "The monthly and yearly switch." },
    plan: { description: "Each plan card." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        display: grid;
        gap: 22px;
        justify-items: center;
        width: 100%;
        max-width: 920px;
        margin-inline: auto;
        container-type: inline-size;
      }
      nd-segmented-control {
        width: min(100%, 390px);
      }
      .grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 14px;
        width: 100%;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .grid > li {
        display: grid;
      }
      @container (min-width: 640px) {
        .grid {
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    // The page owns the starting period: a new `selected` moves the switch.
    const [period, setPeriod] = useOwnedState<Period>(props.selected);

    const plans: readonly Plan[] = props.plans ?? [];
    const saving = yearlySaving(plans);
    const badge = saving.most === 0 ? "" : t(saving.same ? "save" : "saveUpTo", { n: saving.most });
    const note = t(period === "yearly" ? "billedYearly" : "billedMonthly");

    return (
      <section class={rootClass(props.theme, true, "root")} aria-label={t("plans")}>
        <nd-segmented-control
          exportparts={EXPORT_PARTS["nd-segmented-control"]}
          part={part("switch")}
          texts={{ label: t("billing") }}
          selected={period}
          options={[
            { id: "monthly", label: t("monthly") },
            { id: "yearly", label: t("yearly"), badge },
          ]}
          locale={locale}
          {...on<{ selected: string }>("nd-segmented-control:change", ({ selected }) => {
            if (!isPeriod(selected) || selected === period) return;
            setPeriod(selected);
            emit("change", { selected });
          })}
        />
        <ul class="grid">
          {plans.map((plan, at) => (
            <li key={plan.id}>
              <nd-plan-card
                exportparts={EXPORT_PARTS["nd-plan-card"]}
                level={props.level}
                part={part("plan")}
                style={{ "--nd-i": at }}
                heading={plan.name}
                blurb={plan.blurb}
                badge={plan.featured === true ? t("popular") : undefined}
                amount={priceOf(plan, period)}
                currency={props.currency}
                per={t("perMonth")}
                note={note}
                features={plan.features ?? []}
                texts={{ cta: t("cta", { plan: plan.name }) }}
                link={plan.link}
                featured={plan.featured === true}
                locale={locale}
                {...on("nd-plan-card:select", () => {
                  emit("select", { plan: plan.id, period });
                })}
              >
                {plan.name}
              </nd-plan-card>
            </li>
          ))}
        </ul>
      </section>
    );
  },
});
