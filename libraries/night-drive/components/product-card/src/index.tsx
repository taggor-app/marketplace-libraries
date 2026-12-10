/**
 * Product card (`nd-product-card`): a product with color and size variants. The picture is an
 * abstract object drawn in SVG in code (no brand, no photo): a swatch recolors it with a smooth
 * transition, a size makes it grow or shrink with a spring, the price rolls when a variant changes
 * it, and the add button turns into a check that draws itself while the product hops.
 *
 * - real radio groups (arrows, Home and End) for colors and sizes;
 * - name, price, colors and sizes by props, so the page decides every figure; a swatch color
 *   goes into a style only when it is a hex color;
 * - events for the page's own cart (`change`, `add`): the card stores nothing;
 * - built from other Night Drive components: `nd-price-tag`, `nd-segmented-control` (the sizes)
 *   and `nd-button` (add).
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { focusNth, rovingIndex } from "../../../shared/keys";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { CURRENCY_PROP, formatPrice } from "../../../shared/price";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import {
  ALT_PROP,
  IMAGE_FIELDS,
  IMAGE_PROP,
  Picture,
  pictureStyles,
} from "../../../shared/picture";
import { directedKey } from "../../../shared/direction";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { ADDED_MS, priceOf, safeColor, scaleOf } from "./variant";
import type { Color, Size } from "./variant";

export default defineTaggorComponent({
  name: "nd-product-card",
  tag: "nd-product-card",
  title: "Product card",
  description:
    "A product card with a picture drawn in code: swatches recolor it, sizes resize it, the price rolls and the add button confirms with a check.",
  props: {
    heading: prop.string({
      maxLength: 60,
      description: "The product's name.",
    }),
    blurb: prop.string({ maxLength: 80, description: "A line under the name." }),
    price: prop.number({
      min: 0,
      max: 1000000,
      default: 0,
      description: "The base price, before what a size adds.",
    }),
    currency: CURRENCY_PROP,
    image: IMAGE_PROP,
    alt: ALT_PROP,
    link: prop.url({ description: "Makes the name a link to the product's page." }),
    colors: prop.array({
      description:
        "The colors: an id, the name shown, a hex color and, optionally, the image of the product in that color and what the color adds to the price.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 30 },
          color: { type: "string", minLength: 4, maxLength: 7 },
          image: IMAGE_FIELDS.image,
          extra: { type: "number", min: 0, max: 1000000 },
        },
        required: ["id", "label", "color"],
      },
      minItems: 1,
      maxItems: 6,
    }),
    sizes: prop.array({
      description:
        "The sizes, up to five: an id, the text shown and what the size adds to the price.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 16 },
          extra: { type: "number", min: 0, max: 1000000 },
        },
        required: ["id", "label"],
      },
      minItems: 1,
      maxItems: 5,
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor chose another color or size.",
      detail: {
        type: "object",
        fields: {
          color: { type: "string", maxLength: 40 },
          size: { type: "string", maxLength: 40 },
          price: { type: "number", min: 0 },
        },
        required: ["color", "size", "price"],
      },
    },
    add: {
      description: "The visitor pressed the add button.",
      detail: {
        type: "object",
        fields: {
          color: { type: "string", maxLength: 40 },
          size: { type: "string", maxLength: 40 },
          price: { type: "number", min: 0 },
        },
        required: ["color", "size", "price"],
      },
    },
  },
  parts: {
    picture: { description: "The picture area." },
    price: { description: "The price." },
    swatch: { description: "Each color swatch." },
    sizes: { description: "The size switch." },
    button: { description: "The add button." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    pictureStyles,
    surfaceStyles,
    css`
      .root {
        --nd-rise: 14px;
        --color: var(--g-a);
        --scale: 1;
        --dot: var(--g-a);
        display: grid;
        gap: 16px;
        width: 100%;
        max-width: 360px;
        margin-inline: auto;
        padding: 14px 14px 18px;
        container-type: inline-size;
      }
      .obj.off {
        display: none;
      }
      .shot {
        position: absolute;
        inset: 0;
      }
      .art {
        position: relative;
        display: grid;
        place-items: center;
        aspect-ratio: 4 / 3;
        overflow: hidden;
        border-radius: var(--g-r2);
        background-color: color-mix(in oklab, var(--color) 16%, transparent);
        background-image: radial-gradient(
          circle at 50% 38%,
          color-mix(in oklab, var(--color) 22%, transparent),
          transparent 62%
        );
        transition: background-color 0.5s linear;
      }
      .art svg.obj {
        width: 100%;
        height: 100%;
        transition: transform 0.7s var(--g-spring);
      }
      .art:hover svg.obj {
        transform: translateY(-4px) rotate(-2deg);
      }
      .grow {
        transform-origin: 120px 150px;
        transform: scale(var(--scale));
        transition: transform 0.7s var(--g-spring);
      }
      .hop {
        transform-origin: 120px 150px;
      }
      .hop.go {
        animation: hop 0.6s var(--g-out);
      }
      .obj * {
        transition:
          fill 0.5s linear,
          stroke 0.5s linear;
      }
      .floor-a {
        stop-color: #000000;
        stop-opacity: 0.34;
      }
      .floor-b {
        stop-color: #000000;
        stop-opacity: 0;
      }
      .body {
        fill: var(--color);
      }
      .deep {
        fill: color-mix(in oklab, var(--color) 68%, #000000);
      }
      .ring {
        fill: none;
        stroke: color-mix(in oklab, var(--color) 42%, #000000);
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-dasharray: 0.1 6.2;
      }
      .rim {
        fill: none;
        stroke: color-mix(in oklab, var(--color) 50%, #ffffff);
        stroke-width: 1.6;
        opacity: 0.7;
      }
      .strap {
        fill: none;
        stroke: color-mix(in oklab, var(--color) 62%, #000000);
        stroke-width: 6;
        stroke-linecap: round;
      }
      .key {
        fill: color-mix(in oklab, var(--color) 35%, #ffffff);
      }
      .stop-a {
        stop-color: #ffffff;
        stop-opacity: 0.34;
      }
      .stop-b {
        stop-color: #ffffff;
        stop-opacity: 0;
      }
      .stop-c {
        stop-color: #000000;
        stop-opacity: 0;
      }
      .stop-d {
        stop-color: #000000;
        stop-opacity: 0.3;
      }
      .info {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 0 4px;
      }
      .name {
        margin: 0;
        font-size: 20px;
        font-weight: 650;
        line-height: 1.25;
        letter-spacing: -0.02em;
      }
      .blurb {
        margin: 2px 0 0;
        font-size: 13px;
        color: var(--g-ink2);
      }
      .opts {
        display: grid;
        gap: 10px;
        padding: 0 4px;
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 12px;
      }
      .lab {
        font-size: 13px;
        font-weight: 550;
        color: var(--g-ink2);
      }
      .lab b {
        display: inline-block;
        font-weight: 650;
        color: var(--g-ink);
        animation: in 0.4s var(--g-out);
      }
      .set {
        display: flex;
        flex-wrap: wrap;
        gap: 2px;
      }
      .dot {
        position: relative;
        display: grid;
        place-items: center;
        width: 36px;
        height: 36px;
        padding: 0;
        background-color: transparent;
        border: 0;
        border-radius: 50%;
        cursor: pointer;
      }
      .dot::before {
        content: "";
        position: absolute;
        inset: 3px;
        border-radius: 50%;
        box-shadow: inset 0 0 0 2px var(--g-ink);
        opacity: 0;
        transform: scale(0.6);
        transition:
          opacity 0.2s linear,
          transform 0.5s var(--g-spring);
      }
      .dot[aria-checked="true"]::before {
        opacity: 1;
        transform: scale(1);
      }
      .dot span {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background-color: var(--dot);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-ink) 22%, transparent);
        transition: transform 0.4s var(--g-spring);
      }
      .dot:hover span {
        transform: scale(1.18);
      }
      .dot[aria-checked="true"] span {
        transform: scale(0.9);
      }
      .info {
        --nd-delay: 0.08s;
      }
      .opts {
        --nd-delay: 0.16s;
      }
      nd-button {
        --nd-delay: 0.24s;
        display: block;
      }
      nd-segmented-control {
        flex: 1;
        max-width: 260px;
      }
      .nd-wait .grow {
        transform: scale(0.6);
      }
      @keyframes hop {
        0% {
          transform: translateY(0) scale(1);
        }
        30% {
          transform: translateY(-12px) scale(1.04, 0.97);
        }
        60% {
          transform: translateY(0) scale(0.97, 1.04);
        }
        100% {
          transform: translateY(0) scale(1);
        }
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(5px);
        }
      }
      @container (max-width: 290px) {
        .name {
          font-size: 16px;
        }
        .info {
          flex-direction: column;
          gap: 4px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const [colorAt, setColorAt] = useState(0);
    const [sizeAt, setSizeAt] = useState<number | undefined>(undefined);
    // How many times the visitor pressed add: a new press hops the product and restarts the wait.
    const [presses, setPresses] = useState(0);
    const [done, setDone] = useState(false);

    useEffect(() => {
      if (!done) return;
      const timer = setTimeout(() => {
        setDone(false);
      }, ADDED_MS);
      return () => {
        clearTimeout(timer);
      };
      // `presses` restarts the wait when the visitor adds again while the button still says added.
    }, [done, presses]);

    const colors: readonly Color[] = props.colors ?? [];
    const sizes: readonly Size[] = props.sizes ?? [];
    // Without a choice the middle size is the one shown, the usual default of a product page.
    const sizeIndex = Math.min(sizes.length - 1, sizeAt ?? Math.floor((sizes.length - 1) / 2));
    const colorIndex = Math.min(colors.length - 1, colorAt);
    const color = colors[colorIndex];
    const size = sizes[sizeIndex];
    const name = givenText(props.heading) ?? "";
    // The picture of the chosen color, else the product's; without either, the drawing.
    const image = color?.image ?? props.image;
    const blurb = givenText(props.blurb);
    const amount = priceOf(props.price, size, color);
    const price = formatPrice(locale, amount, props.currency);
    const paint = safeColor(color?.color);

    const tell = (nextColor: number, nextSize: number) => {
      emit("change", {
        color: colors[nextColor]?.id ?? "",
        size: sizes[nextSize]?.id ?? "",
        price: priceOf(props.price, sizes[nextSize], colors[nextColor]),
      });
    };
    const chooseColor = (at: number) => {
      if (at === colorIndex) return;
      setColorAt(at);
      tell(at, sizeIndex);
    };
    const chooseSize = (at: number) => {
      if (at === sizeIndex) return;
      setSizeAt(at);
      tell(colorIndex, at);
    };
    const add = () => {
      setPresses((before) => before + 1);
      setDone(true);
      emit("add", { color: color?.id ?? "", size: size?.id ?? "", price: amount });
    };

    // Nothing to show until the page gives its content.
    if (name === "") return <article class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <article
        class={rootClass(props.theme, seen, "root", "nd-tile")}
        ref={root}
        aria-label={name}
        style={{
          ...(paint === undefined ? {} : { "--color": paint }),
          "--scale": String(scaleOf(sizeIndex, sizes.length)),
        }}
      >
        <div class="art nd-rise" part={part("picture")}>
          {image === undefined ? null : (
            <Picture
              src={image}
              alt={givenText(props.alt) ?? t("picture", { name, color: color?.label ?? "" })}
              class="shot"
            />
          )}
          <svg
            class={cx("obj", image !== undefined && "off")}
            viewBox="0 0 240 180"
            role="img"
            aria-label={t("picture", { name, color: color?.label ?? "" })}
          >
            <defs>
              <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" class="stop-a" />
                <stop offset="0.38" class="stop-b" />
                <stop offset="0.66" class="stop-c" />
                <stop offset="1" class="stop-d" />
              </linearGradient>
              <radialGradient id="floor">
                <stop offset="0.2" class="floor-a" />
                <stop offset="1" class="floor-b" />
              </radialGradient>
            </defs>
            <ellipse cx="120" cy="155" rx="74" ry="11" fill="url(#floor)" />
            <g class="grow">
              <g class={cx("hop", presses > 0 && "go")} key={presses}>
                <path class="strap" d="M100 34c4-22 36-22 40 0" />
                <rect class="body" x="74" y="30" width="92" height="122" rx="36" />
                <rect x="74" y="30" width="92" height="122" rx="36" fill="url(#shade)" />
                <circle class="key" cx="108" cy="50" r="2.6" />
                <circle class="key" cx="120" cy="50" r="2.6" />
                <circle class="key" cx="132" cy="50" r="2.6" />
                <circle class="deep" cx="120" cy="102" r="31" />
                <circle class="ring" cx="120" cy="102" r="23" />
                <circle class="ring" cx="120" cy="102" r="15.5" />
                <circle class="ring" cx="120" cy="102" r="8" />
                <circle class="rim" cx="120" cy="102" r="31" />
              </g>
            </g>
          </svg>
        </div>

        <div class="info nd-rise">
          <div>
            <Heading level={props.level} class="name">
              {props.link === undefined ? (
                name
              ) : (
                <a class="nd-link" href={props.link}>
                  {name}
                </a>
              )}
            </Heading>
            {blurb === undefined ? null : <p class="blurb">{blurb}</p>}
          </div>
          <nd-price-tag
            exportparts={EXPORT_PARTS["nd-price-tag"]}
            part={part("price")}
            amount={amount}
            currency={props.currency}
            size="lg"
            label={t("price", { price })}
            locale={locale}
          >
            {price}
          </nd-price-tag>
        </div>

        <div class="opts nd-rise">
          <div class="row">
            <span class="lab" id="color">
              {t("color")}
              {": "}
              <b key={color?.id}>{color?.label}</b>
            </span>
            <div
              class="set"
              role="radiogroup"
              aria-label={t("color")}
              onKeyDown={(event) => {
                const next = rovingIndex(directedKey(event), colorIndex, colors.length);
                if (next === undefined) return;
                event.preventDefault();
                chooseColor(next);
                focusNth(event.currentTarget, "[role=radio]", next);
              }}
            >
              {colors.map((option, at) => {
                const dot = safeColor(option.color);
                return (
                  <button
                    type="button"
                    key={option.id}
                    class="dot"
                    part={part("swatch")}
                    style={dot === undefined ? undefined : { "--dot": dot }}
                    role="radio"
                    aria-checked={at === colorIndex ? "true" : "false"}
                    aria-label={option.label}
                    tabIndex={at === colorIndex ? 0 : -1}
                    onClick={() => {
                      chooseColor(at);
                    }}
                  >
                    <span />
                  </button>
                );
              })}
            </div>
          </div>
          {sizes.length < 2 ? null : (
            <div class="row">
              <span class="lab">{t("size")}</span>
              <nd-segmented-control
                exportparts={EXPORT_PARTS["nd-segmented-control"]}
                part={part("sizes")}
                size="sm"
                texts={{ label: t("size") }}
                selected={size?.id}
                options={sizes.map((option) => ({ id: option.id, label: option.label }))}
                locale={locale}
                {...on<{ selected: string }>("nd-segmented-control:change", ({ selected }) => {
                  const at = sizes.findIndex((option) => option.id === selected);
                  if (at >= 0) chooseSize(at);
                })}
              />
            </div>
          )}
        </div>

        <nd-button
          exportparts={EXPORT_PARTS["nd-button"]}
          class="nd-rise"
          part={part("button")}
          icon="plus"
          iconSide="start"
          label={t("add")}
          state={done ? "done" : "idle"}
          locale={locale}
          {...on("nd-button:press", add)}
        >
          {t("add")}
        </nd-button>
        <span class="nd-sr" role="status">
          {done ? t("added") : ""}
        </span>
      </article>
    );
  },
});
