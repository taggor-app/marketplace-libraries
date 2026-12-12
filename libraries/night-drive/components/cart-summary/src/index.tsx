/**
 * Cart summary (`nd-cart-summary`): a small cart with a quantity stepper per line. The totals roll
 * digit by digit as quantities change, a promo code applies with a check that draws itself, and a
 * bar toward the free-shipping threshold fills with a spring.
 *
 * - lines, prices and the threshold by props, so the page decides every figure;
 * - a stepper named after its line, a labelled code field, a progress bar and the total
 *   announced in a polite live region;
 * - events for the page's own checkout (`change`, `checkout`): the cart stores nothing and
 *   charges nothing;
 * - a promo code checked by the page, so no code is ever sent to the visitor: with `promo` the
 *   field shows, the `promo` event carries what was typed and the page answers with `discount`
 *   (a percent or a fixed amount) or `promoError`;
 * - shipping and tax as lines of their own when the page gives them;
 * - built from other Night Drive components: `nd-number-stepper` (quantities), `nd-price-tag`
 *   (line totals), `nd-progress-bar` (free shipping), `nd-text-field` and `nd-button` (the
 *   promo code), `nd-icon-button` (remove the code) and `nd-button` (checkout).
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { fieldValue } from "../../../shared/fields";
import { CheckDisc } from "../../../shared/icons";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { Roll, rollStyles } from "../../../shared/roll";
import { useOwnedState } from "../../../shared/state";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { CURRENCY_PROP, currencyDecimals, formatPrice } from "../../../shared/price";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { clampQuantity, MAX_QUANTITY, totalsOf } from "./cart";
import type { Code, Item } from "./cart";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/**
 * The detail of both events: the lines, the code and the money. Not one `as const`: the SDK takes
 * mutable `required` lists, so each literal is narrowed on its own.
 */
const DETAIL = {
  type: "object" as const,
  fields: {
    items: {
      type: "array" as const,
      maxItems: 8,
      items: {
        type: "object" as const,
        fields: {
          id: { type: "string" as const, maxLength: 40 },
          quantity: { type: "number" as const, integer: true as const, min: 0, max: 99 },
        },
        required: ["id" as const, "quantity" as const],
      },
    },
    code: { type: "string" as const, maxLength: 20 },
    subtotal: { type: "number" as const, min: 0 },
    discount: { type: "number" as const, min: 0 },
    shipping: { type: "number" as const, min: 0 },
    tax: { type: "number" as const, min: 0 },
    total: { type: "number" as const, min: 0 },
  },
  required: [
    "items" as const,
    "code" as const,
    "subtotal" as const,
    "discount" as const,
    "shipping" as const,
    "tax" as const,
    "total" as const,
  ],
};

export default defineTaggorComponent({
  name: "nd-cart-summary",
  tag: "nd-cart-summary",
  title: "Cart summary",
  description:
    "A small cart: quantity steppers, totals that roll, a promo code that applies with a drawn check and a bar toward free shipping.",
  props: {
    items: prop.array({
      description:
        "The lines of the cart: an id, the name, the unit price and the quantity; note is a short line under the name, like a size.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          name: { type: "string", minLength: 1, maxLength: 60 },
          price: { type: "number", min: 0, max: 1000000 },
          quantity: { type: "number", integer: true, min: 0, max: 99 },
          note: { type: "string", maxLength: 60 },
        },
        required: ["id", "name", "price", "quantity"],
      },
      minItems: 1,
      maxItems: 8,
    }),
    currency: CURRENCY_PROP,
    freeShippingAt: prop.number({
      min: 0,
      max: 1000000,
      description:
        "The total from which shipping is free; without it there is no free-shipping bar.",
    }),
    checkoutLink: prop.url({
      description:
        "Makes the checkout button a link to this address; the checkout event still fires.",
    }),
    promo: prop.boolean({
      description:
        "Shows the promo code field. The page checks each code: the promo event carries what was typed and the page answers with discount or promoError.",
    }),
    discount: prop.object({
      description:
        "The promo code in force, set by the page: its code and either percent (of the subtotal) or amount (fixed).",
      fields: {
        code: { type: "string", minLength: 1, maxLength: 20 },
        percent: { type: "number", min: 0, max: 100 },
        amount: { type: "number", min: 0, max: 1000000 },
      },
      required: ["code"],
    }),
    promoError: prop.string({
      maxLength: 160,
      description: "Why the page refused the code the visitor asked for; shown on the field.",
    }),
    shipping: prop.number({
      min: 0,
      max: 1000000,
      description:
        "The shipping cost: a line of its own, added to the total, and free once freeShippingAt is reached.",
    }),
    tax: prop.number({
      min: 0,
      max: 1000000,
      description: "The tax: a line of its own, added to the total.",
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor changed a quantity or the promo code.",
      detail: DETAIL,
    },
    checkout: {
      description: "The visitor pressed the checkout button.",
      detail: DETAIL,
    },
    promo: {
      description:
        "The visitor asked for a code (the page checks it), or removed the code in force (an empty code).",
      detail: {
        type: "object",
        fields: { code: { type: "string", maxLength: 20 } },
        required: ["code"],
      },
    },
  },
  parts: {
    line: { description: "Each line of the cart." },
    shipping: { description: "The free-shipping bar." },
    promo: { description: "The promo code field." },
    total: { description: "The total." },
    button: { description: "The checkout button." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    rollStyles,
    css`
      .root {
        display: grid;
        gap: 18px;
        width: 100%;
        max-width: 440px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .head .nd-title {
        font-size: 20px;
        letter-spacing: -0.02em;
      }
      .lines {
        display: grid;
        gap: 14px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .line {
        display: grid;
        grid-template-columns: 1fr auto 76px;
        align-items: center;
        gap: 4px 12px;
        transition:
          opacity 0.3s linear,
          transform 0.7s var(--g-spring);
        transition-delay: 0s, calc(var(--nd-i, 0) * 70ms);
      }
      .line.off .what,
      .line.off .sum {
        opacity: 0.45;
      }
      .what {
        min-width: 0;
        transition: opacity 0.3s linear;
      }
      .name {
        margin: 0;
        font-size: 15px;
        font-weight: 620;
        line-height: 1.3;
        overflow-wrap: anywhere;
      }
      .each {
        margin: 0;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
        color: var(--g-ink2);
      }
      .sum {
        justify-self: end;
        transition: opacity 0.3s linear;
      }
      .ship {
        display: grid;
        gap: 8px;
      }
      .ship p {
        display: flex;
        align-items: center;
        gap: 7px;
        min-height: 20px;
        margin: 0;
        font-size: 13px;
        font-weight: 550;
        color: var(--g-ink2);
      }
      .ship p span {
        animation: in 0.45s var(--g-out);
      }
      .ship.free p {
        color: var(--g-a-text);
      }
      .ship svg {
        flex: none;
        width: 18px;
        height: 18px;
        fill: none;
        stroke: var(--g-on-a);
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
        animation: pop 0.6s var(--g-spring);
      }
      .ship circle {
        fill: var(--g-a);
        stroke: none;
      }
      .ship svg path {
        stroke-dasharray: 12;
        animation: draw 0.45s 0.2s var(--g-out) backwards;
      }
      .promo {
        display: grid;
        grid-template-columns: 1fr auto;
        align-items: start;
        gap: 8px;
      }
      .promo nd-button {
        margin-top: 5px;
      }
      .code {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 46px;
        padding: 0;
        padding-inline: 12px 5px;
        border-radius: var(--g-r3);
        background-color: var(--g-a-soft);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-a) 40%, transparent);
        animation: in 0.45s var(--g-out);
      }
      .code > svg {
        flex: none;
        width: 20px;
        height: 20px;
        fill: none;
        stroke: var(--g-on-a);
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
        animation: pop 0.6s var(--g-spring);
      }
      .code > svg circle {
        fill: var(--g-a);
        stroke: none;
      }
      .code > svg path {
        stroke-dasharray: 12;
        animation: draw 0.45s 0.25s var(--g-out) backwards;
      }
      .code p {
        flex: 1;
        min-width: 0;
        margin: 0;
        overflow: hidden;
        font-size: 14px;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--g-ink2);
      }
      .code b {
        margin-inline-end: 6px;
        font-weight: 700;
        letter-spacing: 0.04em;
        color: var(--g-ink);
      }
      .sums {
        display: grid;
        gap: 6px;
        margin: 0;
        padding-top: 16px;
        border-top: 1px solid var(--g-line);
      }
      .sums div {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        font-size: 14px;
        color: var(--g-ink2);
      }
      .sums dt,
      .sums dd {
        margin: 0;
      }
      .sums dd {
        font-variant-numeric: tabular-nums;
        font-weight: 600;
      }
      .sums .cut {
        color: var(--g-a-text);
        animation: in 0.45s var(--g-out);
      }
      .sums .total {
        margin-top: 4px;
        color: var(--g-ink);
      }
      .total dt {
        font-size: 15px;
        font-weight: 650;
      }
      .total dd {
        font-size: 28px;
        line-height: 1.1;
      }
      .pay {
        display: block;
      }
      .root {
        --nd-rise: 14px;
      }
      .nd-wait .line {
        opacity: 0;
        transform: translateY(14px);
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(6px);
        }
      }
      @keyframes pop {
        from {
          transform: scale(0.4);
        }
      }
      @keyframes draw {
        from {
          stroke-dashoffset: 12;
        }
      }
      @container (max-width: 310px) {
        .line {
          grid-template-columns: 1fr auto;
        }
        .what {
          grid-column: 1 / -1;
        }
        .sum {
          justify-self: start;
          grid-row: 2;
          grid-column: 1;
        }
        nd-number-stepper {
          grid-row: 2;
          grid-column: 2;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    // The quantities the visitor changed, by line id; a line not in here keeps the page's quantity.
    const [changed, setChanged] = useState<Readonly<Record<string, number>>>({});
    // The code in force: the one the page gives (`discount`), until the visitor changes it.
    const [code, setCode] = useOwnedState<Code | undefined>(
      props.discount,
      JSON.stringify(props.discount ?? null),
    );
    const codeField = useRef<HTMLElement>(null);
    // With `promo`, a code waits for the page's answer: a new `discount` or a `promoError`.
    const [asking, setAsking] = useState(false);
    const [errorSeen, setErrorSeen] = useState(false);
    useEffect(() => {
      setAsking(false);
      setErrorSeen(false);
    }, [JSON.stringify(props.discount ?? null), props.promoError]);

    const given: readonly Item[] = props.items ?? [];
    const withQuantities = (quantities: Readonly<Record<string, number>>): Item[] =>
      given.map((item) => ({
        ...item,
        quantity: clampQuantity(quantities[item.id] ?? item.quantity),
      }));
    const items = withQuantities(changed);
    const freeShippingAt = props.freeShippingAt ?? 0;
    const extras = { shipping: props.shipping, tax: props.tax };
    const totals = totalsOf(items, code, freeShippingAt, extras);
    // Every amount of the cart shows the currency's own decimals: 2 for dollars, none for yen.
    const places = currencyDecimals(props.currency);
    const money = (amount: number) => formatPrice(locale, amount, props.currency, places);

    const detail = (lines: readonly Item[], applied: Code | undefined) => {
      const sums = totalsOf(lines, applied, freeShippingAt, extras);
      return {
        items: lines.map((item) => ({ id: item.id, quantity: item.quantity })),
        code: applied?.code ?? "",
        subtotal: sums.subtotal,
        discount: sums.discount,
        shipping: sums.shipping,
        tax: sums.tax,
        total: sums.total,
      };
    };
    const setQuantity = (item: Item, quantity: number) => {
      const next = clampQuantity(quantity);
      if (next === item.quantity) return;
      const quantities = { ...changed, [item.id]: next };
      setChanged(quantities);
      emit("change", detail(withQuantities(quantities), code));
    };
    const apply = (event: Event) => {
      event.preventDefault();
      const typed = fieldValue(codeField.current).trim();
      if (typed === "") return;
      setAsking(true);
      emit("promo", { code: typed.slice(0, 20) });
    };
    const removeCode = () => {
      setCode(undefined);
      emit("change", detail(items, undefined));
      emit("promo", { code: "" });
    };
    const codeError = errorSeen ? undefined : givenText(props.promoError);
    /** What a code takes off, in words: "10% off" or "$5.00 off". */
    const saving = (applied: Code) =>
      applied.percent === undefined
        ? t("offAmount", { amount: money(totals.discount) })
        : t("off", { percent: applied.percent });

    /** An amount that rolls for the eye, with its text for a screen reader. */
    const rolled = (amount: number) => (
      <>
        <span class="nd-sr">{money(amount)}</span>
        <Roll text={money(amount)} />
      </>
    );

    const check = <CheckDisc />;

    return (
      <section
        class={rootClass(props.theme, seen, "root", "nd-tile")}
        ref={root}
        aria-labelledby="title"
      >
        <div class="head nd-rise">
          <Heading level={props.level} class="nd-title" id="title">
            {t("title")}
          </Heading>
          <span class="nd-chip">
            {t(totals.units === 1 ? "item" : "items", { n: totals.units })}
          </span>
        </div>

        <ul class="lines">
          {items.map((item, at) => (
            <li
              key={item.id}
              class={cx("line", item.quantity === 0 && "off")}
              part={part("line")}
              style={{ "--nd-i": String(at + 1) }}
            >
              <div class="what">
                <p class="name">{item.name}</p>
                {givenText(item.note) === undefined ? null : (
                  <p class="each">{givenText(item.note)}</p>
                )}
                <p class="each">{t("each", { price: money(item.price) })}</p>
              </div>
              <nd-number-stepper
                exportparts={EXPORT_PARTS["nd-number-stepper"]}
                compact
                min={0}
                max={MAX_QUANTITY}
                value={item.quantity}
                label={item.name}
                locale={locale}
                {...on<{ value: number }>("nd-number-stepper:change", ({ value }) => {
                  setQuantity(item, value);
                })}
              >
                {item.quantity}
              </nd-number-stepper>
              <nd-price-tag
                exportparts={EXPORT_PARTS["nd-price-tag"]}
                class="sum"
                size="sm"
                amount={item.price * item.quantity}
                currency={props.currency}
                decimals={places}
                label={t("lineTotal", { price: money(item.price * item.quantity) })}
                locale={locale}
              >
                {money(item.price * item.quantity)}
              </nd-price-tag>
            </li>
          ))}
        </ul>

        {freeShippingAt > 0 ? (
          <div
            class={cx("ship", "nd-rise", totals.free && "free")}
            part={part("shipping")}
            style={{ "--nd-delay": "0.24s" }}
          >
            <p>
              {totals.free ? check : null}
              <span key={totals.free ? "free" : "left"}>
                {totals.free ? t("free") : t("toFree", { amount: money(totals.left) })}
              </span>
            </p>
            <nd-progress-bar
              exportparts={EXPORT_PARTS["nd-progress-bar"]}
              size="sm"
              progress={Math.round(totals.share * 100)}
              label={t("shipping")}
              locale={locale}
            />
          </div>
        ) : null}

        {code === undefined && !props.promo ? null : code === undefined ? (
          <form
            class="promo nd-rise"
            part={part("promo")}
            style={{ "--nd-delay": "0.3s" }}
            onSubmit={apply}
          >
            <nd-text-field
              exportparts={EXPORT_PARTS["nd-text-field"]}
              ref={codeField}
              label={t("promo")}
              maxLength={20}
              error={codeError}
              locale={locale}
              {...on("nd-text-field:input", () => {
                setErrorSeen(true);
              })}
            />
            <nd-button
              exportparts={EXPORT_PARTS["nd-button"]}
              submit
              variant="soft"
              icon="none"
              label={t("apply")}
              state={asking ? "busy" : "idle"}
              locale={locale}
            >
              {t("apply")}
            </nd-button>
          </form>
        ) : (
          <div class="code nd-rise" part={part("promo")} style={{ "--nd-delay": "0.3s" }}>
            {check}
            <p>
              <b>{code.code}</b>
              {saving(code)}
            </p>
            <nd-icon-button
              exportparts={EXPORT_PARTS["nd-icon-button"]}
              size="sm"
              icon="close"
              label={t("remove", { code: code.code })}
              locale={locale}
              {...on("nd-icon-button:press", removeCode)}
            >
              {t("remove", { code: code.code })}
            </nd-icon-button>
          </div>
        )}

        <dl class="sums nd-rise" style={{ "--nd-delay": "0.36s" }}>
          <div>
            <dt>{t("subtotal")}</dt>
            <dd>{rolled(totals.subtotal)}</dd>
          </div>
          {code === undefined ? null : (
            <div class="cut">
              <dt>{t("discount")}</dt>
              <dd>
                <span class="nd-sr">{money(-totals.discount)}</span>
                <span aria-hidden="true">−</span>
                <Roll text={money(totals.discount)} />
              </dd>
            </div>
          )}
          {props.shipping === undefined ? null : (
            <div>
              <dt>{t("shippingCost")}</dt>
              <dd>{totals.shipping === 0 ? t("freeShipping") : <>{rolled(totals.shipping)}</>}</dd>
            </div>
          )}
          {props.tax === undefined ? null : (
            <div>
              <dt>{t("tax")}</dt>
              <dd>{rolled(totals.tax)}</dd>
            </div>
          )}
          <div class="total">
            <dt>{t("total")}</dt>
            <dd class="nd-num" part={part("total")}>
              {rolled(totals.total)}
            </dd>
          </div>
        </dl>

        <nd-button
          exportparts={EXPORT_PARTS["nd-button"]}
          class="pay nd-rise"
          part={part("button")}
          style={{ "--nd-delay": "0.42s" }}
          size="lg"
          label={t("checkout")}
          icon="arrow-right"
          link={props.checkoutLink}
          disabled={totals.units === 0}
          locale={locale}
          {...on("nd-button:press", () => {
            emit("checkout", detail(items, code));
          })}
        >
          {t("checkout")}
        </nd-button>
        <span class="nd-sr" role="status">
          {code === undefined ? "" : `${t("applied", { code: code.code, saving: saving(code) })} `}
          {t("totalNow", { price: money(totals.total) })}
        </span>
      </section>
    );
  },
});
