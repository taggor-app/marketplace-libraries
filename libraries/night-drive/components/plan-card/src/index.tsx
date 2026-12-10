/**
 * Plan card (`nd-plan-card`): one plan of a pricing table. A name, a short pitch, a price that
 * rolls when it changes, what the plan includes and a button.
 *
 * - `featured` rings the card with a light that sweeps once on first sight and keeps turning on
 *   hover, and makes its button the solid one;
 * - the card rises into place on first sight; a parent staggers several cards with `--nd-i`;
 * - built from other Night Drive components: `nd-price-tag`, `nd-check-list` and `nd-button`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css } from "../../../shared/css";
import { on } from "../../../shared/events";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { CURRENCY_PROP, formatPrice } from "../../../shared/price";
import { givenText } from "../../../shared/text";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-plan-card",
  tag: "nd-plan-card",
  title: "Plan card",
  description:
    "One plan of a pricing table: name, pitch, a price that rolls, what it includes and a button. A featured plan is ringed by a moving light.",
  props: {
    heading: prop.string({ maxLength: 30, description: "The plan's name." }),
    blurb: prop.string({ maxLength: 60, description: "A short pitch under the name." }),
    badge: prop.string({
      maxLength: 24,
      description: "A small highlight next to the name, like Most popular.",
    }),
    amount: prop.number({ min: 0, max: 1e9, default: 0, description: "The price." }),
    currency: CURRENCY_PROP,
    per: prop.string({ maxLength: 24, description: "A short text after the price, like /mo." }),
    note: prop.string({
      maxLength: 60,
      description: "A line under the price, like Billed once a year.",
    }),
    features: prop.array({
      description: "What the plan includes, one line each.",
      items: { type: "string", minLength: 1, maxLength: 120 },
      maxItems: 8,
      default: [],
    }),
    link: prop.url({ description: "Makes the button a link to this address." }),
    featured: prop.boolean({
      description: "Rings the card with light and makes its button solid.",
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    select: {
      description: "The visitor pressed the plan's button: the plan's name and price, as shown.",
      detail: {
        type: "object",
        fields: {
          heading: { type: "string", maxLength: 30 },
          amount: { type: "number", min: 0, max: 1e9 },
        },
        required: ["heading", "amount"],
      },
      composed: false,
    },
  },
  parts: { card: { description: "The card." } },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      :host {
        height: 100%;
      }
      .card {
        position: relative;
        display: grid;
        grid-template-rows: auto auto 1fr auto;
        gap: 16px;
        height: 100%;
        padding: 22px;
        border-radius: var(--g-r);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        container-type: inline-size;
        transition:
          transform 0.6s var(--g-spring),
          opacity 0.5s var(--g-out),
          background-color 0.3s linear;
        transition-delay: calc(var(--nd-i, 0) * 90ms), calc(var(--nd-i, 0) * 90ms), 0s;
      }
      .card:hover {
        transform: translateY(-4px);
        transition-delay: 0s;
        background-color: var(--g-fill2);
      }
      .card.nd-wait {
        opacity: 0;
        transform: translateY(22px);
      }
      .card.hot {
        background-color: color-mix(in oklab, var(--g-a) 9%, var(--g-fill));
        box-shadow:
          inset 0 0 0 1.5px color-mix(in oklab, var(--g-a) 45%, transparent),
          0 24px 48px -30px var(--g-a-glow);
      }
      .card.hot:hover {
        background-color: color-mix(in oklab, var(--g-a) 13%, var(--g-fill));
      }
      .ring {
        position: absolute;
        inset: 0;
        padding: 1.5px;
        overflow: hidden;
        border-radius: inherit;
        -webkit-mask:
          linear-gradient(#000000 0 0) content-box,
          linear-gradient(#000000 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        pointer-events: none;
      }
      .ring::before {
        content: "";
        position: absolute;
        inset: -60%;
        background-image: conic-gradient(
          from 0deg,
          transparent 0 62%,
          var(--g-a) 82%,
          #ffffff 90%,
          transparent 100%
        );
        animation: turn 2.8s var(--g-out) 0.4s 1 both;
      }
      .nd-wait .ring::before {
        animation: none;
        opacity: 0;
      }
      .card.hot:hover .ring::before {
        animation: turn 3.2s linear infinite;
      }
      @keyframes turn {
        from {
          transform: rotate(0deg);
        }
        to {
          transform: rotate(720deg);
        }
      }
      .head {
        display: grid;
        gap: 2px;
      }
      .name {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin: 0;
        font-size: 16px;
        font-weight: 650;
        letter-spacing: -0.01em;
      }
      .badge {
        padding: 3px 9px;
        font-size: 11.5px;
        font-weight: 650;
        letter-spacing: 0;
        white-space: nowrap;
        border-radius: 999px;
        color: var(--g-a-text);
        background-color: var(--g-a-soft);
      }
      .blurb {
        margin: 0;
        font-size: 13.5px;
        color: var(--g-ink2);
      }
      .cost {
        display: grid;
        gap: 4px;
        min-height: 46px;
      }
      .note {
        min-height: 1.4em;
        margin: 0;
        font-size: 12.5px;
        color: var(--g-ink3);
      }
      .note span {
        display: inline-block;
        animation: note 0.5s var(--g-spring) both;
      }
      @keyframes note {
        from {
          opacity: 0;
          transform: translateY(6px);
        }
      }
      .includes {
        padding-top: 14px;
        border-top: 1px solid var(--g-line);
      }
      nd-button {
        display: block;
      }
      @container (max-width: 220px) {
        .card {
          padding: 18px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const plan = givenText(props.heading);
    const label = plan === undefined ? undefined : t("cta", { plan });
    const badge = givenText(props.badge);
    const blurb = givenText(props.blurb);
    const note = givenText(props.note);
    const price = formatPrice(locale, props.amount, props.currency);

    // Nothing to show until the page gives its content.
    if (plan === undefined)
      return <article class={rootClass(props.theme, seen, "card")} ref={root} />;
    return (
      <article
        class={rootClass(props.theme, seen, "card", props.featured && "hot")}
        part={context.part("card")}
        ref={root}
      >
        {props.featured ? <span class="ring" aria-hidden="true" /> : null}
        <div class="head">
          <Heading level={props.level} class="name">
            {props.heading}
            {badge === undefined ? null : <span class="badge">{badge}</span>}
          </Heading>
          {blurb === undefined ? null : <p class="blurb">{blurb}</p>}
        </div>
        <div class="cost">
          <nd-price-tag
            exportparts={EXPORT_PARTS["nd-price-tag"]}
            amount={props.amount}
            currency={props.currency}
            per={props.per}
            size="xl"
            locale={locale}
          >
            {price} {props.per}
          </nd-price-tag>
          <p class="note">{note === undefined ? null : <span key={note}>{note}</span>}</p>
        </div>
        <div class="includes">
          <nd-check-list
            exportparts={EXPORT_PARTS["nd-check-list"]}
            items={props.features}
            label={plan === undefined ? undefined : t("includes", { plan })}
            locale={locale}
          >
            {props.features.join(" · ")}
          </nd-check-list>
        </div>
        {label === undefined ? null : (
          <nd-button
            exportparts={EXPORT_PARTS["nd-button"]}
            label={label}
            icon="arrow-right"
            link={props.link}
            variant={props.featured ? "solid" : "outline"}
            locale={locale}
            {...on("nd-button:press", () => {
              context.emit("select", { heading: plan, amount: props.amount });
            })}
          >
            {label}
          </nd-button>
        )}
      </article>
    );
  },
});
