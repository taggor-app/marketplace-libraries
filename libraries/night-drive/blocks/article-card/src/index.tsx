/**
 * Article card (`nd-article-card`): a card for a post, a guide or a story, with its picture, a
 * tag, a title, a line of text and a button.
 *
 * - a picture that is an SVG drawn in code when the page gives no image: a sun, clouds, hills and
 *   a trail;
 * - a real heading at the level the page asks for, and the drawing named for screen readers;
 * - the card and its drawing always show; the heading, the tag, the text and the button only
 *   when given; under `prefers-reduced-motion` the card is simply there;
 * - built from other Night Drive components: `nd-button` (the card's button).
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { textsProp, useTexts } from "../../../shared/wording";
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
    "A card for a post or a guide: its picture is drawn in code when the page gives none, and it has a title, a text and a button.",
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
        width: 100%;
        max-width: 380px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .card {
        display: grid;
        gap: 16px;
        padding: 12px 12px 16px;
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
      }
      .ray {
        fill: var(--g-a-glow);
        opacity: 0.5;
      }
      .cloud {
        fill: color-mix(in oklab, var(--g-raise) 78%, transparent);
      }
      .hill.h1 {
        fill: color-mix(in oklab, var(--g-a) 30%, var(--g-raise));
      }
      .hill.h2 {
        fill: color-mix(in oklab, var(--g-a) 58%, var(--g-raise));
      }
      .hill.h3 {
        fill: color-mix(in oklab, var(--g-a) 84%, var(--g-ink));
      }
      .path {
        fill: none;
        stroke: color-mix(in oklab, var(--g-on-a) 55%, transparent);
        stroke-width: 3;
        stroke-linecap: round;
        stroke-dasharray: 100;
        stroke-dashoffset: 0;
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
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const heading = givenText(props.heading);
    const badge = givenText(props.badge);
    const text = givenText(props.text);
    const cta = givenText(props.cta);

    return (
      <div class={rootClass(props.theme, "root")}>
        <article class="nd-tile card" part={part("card")}>
          <div class="pic" part={part("picture")}>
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
            {badge === undefined ? null : <span class="nd-chip">{badge}</span>}
            {heading === undefined ? null : (
              <Heading level={props.level} class="title">
                {heading}
              </Heading>
            )}
            {text === undefined ? null : <p class="text">{text}</p>}
          </div>

          {cta === undefined ? null : (
            <div class="foot">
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
