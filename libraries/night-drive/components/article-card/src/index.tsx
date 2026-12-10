/**
 * Article card (`nd-article-card`): a card for a post, a guide or a story, with its picture, a
 * tag, a title, a line of text and a button.
 *
 * - on first sight the card rises and its pieces come in one after the other, while the picture
 *   (an SVG drawn in code when the page gives no image) wakes up: the sun rises with a spring, the
 *   hills slide in and the trail draws itself;
 * - a real heading at the level the page asks for, and the drawing named for screen readers;
 * - nothing shows until the page gives a heading; the tag, the text and the button only when
 *   given; under `prefers-reduced-motion` the card is simply there;
 * - built from other Night Drive components: `nd-button` (the card's button).
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { ALT_PROP, IMAGE_PROP, Picture, pictureStyles } from "../../../shared/picture";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-article-card",
  tag: "nd-article-card",
  title: "Article card",
  description:
    "A card for a post or a guide: it rises on first sight, its picture wakes up with a rising sun and its title, text and button come in one after the other.",
  props: {
    badge: prop.string({ maxLength: 24, description: "The small tag." }),
    heading: prop.string({ maxLength: 80, description: "The title." }),
    text: prop.string({ maxLength: 240, description: "The text." }),
    cta: prop.string({ maxLength: 30, description: "The button's text." }),
    link: prop.url({ description: "Makes the button a link to this address." }),
    image: IMAGE_PROP,
    alt: ALT_PROP,
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    press: {
      description: "The visitor pressed the card's button.",
      detail: { type: "object", fields: {} },
    },
  },
  parts: {
    card: { description: "The card." },
    picture: { description: "The picture." },
    button: { description: "The card's button." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    pictureStyles,
    surfaceStyles,
    css`
      .root {
        --i: 0;
        width: 100%;
        max-width: 380px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .card {
        display: grid;
        gap: 16px;
        padding: 12px 12px 16px;
        transition:
          opacity 0.5s var(--g-out),
          transform 0.8s var(--g-spring);
      }
      .nd-wait .card {
        opacity: 0;
        transform: translateY(18px) scale(0.98);
      }
      /* Each piece comes in after the one before it. */
      .in {
        transition:
          opacity 0.45s var(--g-out),
          transform 0.7s var(--g-spring);
        transition-delay: calc(var(--i) * 120ms + 90ms);
      }
      .nd-wait .in {
        opacity: 0;
        transform: translateY(8px);
      }
      .pic {
        aspect-ratio: 16 / 10;
        overflow: hidden;
        border-radius: var(--g-r2);
      }
      .pic svg.off {
        display: none;
      }
      .pic svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      .sky-a {
        stop-color: color-mix(in oklab, var(--g-a) 26%, transparent);
      }
      .sky-b {
        stop-color: color-mix(in oklab, var(--g-a) 5%, transparent);
      }
      .sun {
        fill: var(--g-a);
        transform-origin: 228px 78px;
        transition: transform 1.1s var(--g-spring);
        transition-delay: 0.3s;
      }
      .ray {
        fill: var(--g-a-glow);
        opacity: 0.5;
        transform-origin: 228px 78px;
        transition:
          transform 1.3s var(--g-spring),
          opacity 0.6s linear;
        transition-delay: 0.4s;
      }
      .cloud {
        fill: color-mix(in oklab, var(--g-raise) 78%, transparent);
        transition: transform 1.4s var(--g-out);
        transition-delay: 0.25s;
      }
      .hill {
        transition: transform 1s var(--g-spring);
      }
      .hill.h1 {
        fill: color-mix(in oklab, var(--g-a) 30%, var(--g-raise));
        transition-delay: 0.2s;
      }
      .hill.h2 {
        fill: color-mix(in oklab, var(--g-a) 58%, var(--g-raise));
        transition-delay: 0.3s;
      }
      .hill.h3 {
        fill: color-mix(in oklab, var(--g-a) 84%, var(--g-ink));
        transition-delay: 0.4s;
      }
      .path {
        fill: none;
        stroke: color-mix(in oklab, var(--g-on-a) 55%, transparent);
        stroke-width: 3;
        stroke-linecap: round;
        stroke-dasharray: 100;
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 1.2s var(--g-out);
        transition-delay: 0.7s;
      }
      .nd-wait .sun {
        transform: translateY(70px) scale(0.5);
      }
      .nd-wait .ray {
        transform: scale(0.3);
        opacity: 0;
      }
      .nd-wait .cloud {
        transform: translateX(-40px);
      }
      .nd-wait .hill {
        transform: translateY(60px);
      }
      .nd-wait .path {
        stroke-dashoffset: 100;
      }
      .copy {
        display: grid;
        gap: 10px;
        padding: 0 8px;
      }
      .copy .nd-chip {
        justify-self: start;
      }
      .title {
        margin: 0;
        font-size: 20px;
        font-weight: 680;
        letter-spacing: -0.02em;
        line-height: 1.2;
      }
      .text {
        margin: 0;
        font-size: 14px;
        line-height: 1.5;
        color: var(--g-ink2);
      }
      .foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 2px 8px 0;
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const heading = givenText(props.heading);
    const badge = givenText(props.badge);
    const text = givenText(props.text);
    const cta = givenText(props.cta);
    const order = (index: number) => ({ "--i": String(index) });

    // Nothing to show until the page gives its content.
    if (heading === undefined)
      return <div class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <div class={rootClass(props.theme, seen, "root")} ref={root}>
        <article class="nd-tile card" part={part("card")}>
          <div class="pic in" part={part("picture")} style={order(0)}>
            {props.image === undefined ? null : <Picture src={props.image} alt={props.alt} />}
            <svg
              class={cx(props.image !== undefined && "off")}
              viewBox="0 0 320 200"
              preserveAspectRatio="xMidYMid slice"
              role="img"
              aria-label={t("picture")}
            >
              <defs>
                <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" class="sky-a" />
                  <stop offset="1" class="sky-b" />
                </linearGradient>
              </defs>
              <rect width="320" height="200" fill="url(#sky)" />
              <circle class="ray" cx="228" cy="78" r="46" />
              <circle class="sun" cx="228" cy="78" r="26" />
              <g class="cloud">
                <rect x="46" y="46" width="74" height="18" rx="9" />
                <rect x="70" y="34" width="38" height="18" rx="9" />
              </g>
              <path class="hill h1" d="M0 142C50 108 92 104 140 126S236 150 320 112V200H0Z" />
              <path class="hill h2" d="M0 166C60 134 116 142 168 158S262 168 320 140V200H0Z" />
              <path class="hill h3" d="M0 186C70 164 130 170 190 182S280 186 320 172V200H0Z" />
              <path
                class="path"
                d="M118 200C128 184 150 178 176 172S214 160 222 150"
                pathLength={100}
              />
            </svg>
          </div>

          <div class="copy">
            {badge === undefined ? null : (
              <span class="nd-chip in" style={order(1)}>
                {badge}
              </span>
            )}
            <Heading level={props.level} class="title in" style={order(2)}>
              {heading}
            </Heading>
            {text === undefined ? null : (
              <p class="text in" style={order(3)}>
                {text}
              </p>
            )}
          </div>

          {cta === undefined ? null : (
            <div class="foot in" style={order(4)}>
              <nd-button
                exportparts={EXPORT_PARTS["nd-button"]}
                part={part("button")}
                variant="soft"
                size="sm"
                label={cta}
                icon="arrow-right"
                link={props.link}
                locale={locale}
                {...on("nd-button:press", () => {
                  emit("press", {});
                })}
              >
                {cta}
              </nd-button>
            </div>
          )}
        </article>
      </div>
    );
  },
});
