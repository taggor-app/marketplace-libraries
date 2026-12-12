/**
 * Quote card (`nd-quote-card`): what a customer said, with who said it.
 *
 * - a real `<figure>` with a `<blockquote>` and a `<figcaption>`, so the quote and its author
 *   stay together for a screen reader;
 * - the words rise, and the optional stars fill one after the other;
 * - the author's picture or initials, name and line;
 * - built from other Night Drive components: `nd-user-avatar`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { GLYPH_PATHS } from "../../../shared/glyphs";
import { useSeen } from "../../../shared/motion";
import { EXPORT_PARTS } from "../../../shared/parts";
import { IMAGE_PROP } from "../../../shared/picture";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-quote-card",
  tag: "nd-quote-card",
  title: "Quote card",
  description:
    "What a customer said, with who said it: the words rise and the optional stars fill one after the other.",
  props: {
    quote: prop.string({ maxLength: 600, description: "What was said, without quote marks." }),
    author: prop.string({ maxLength: 80, description: "Who said it." }),
    line: prop.string({ maxLength: 80, description: "A line under the name: a role, a company." }),
    image: IMAGE_PROP,
    rating: prop.number({
      integer: true,
      min: 0,
      max: 5,
      default: 0,
      description: "Stars out of five; 0 shows none.",
    }),
    plain: prop.boolean({ description: "Draws no surface around the quote." }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    card: { description: "The surface around the quote." },
    quote: { description: "The words." },
    author: { description: "The author." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      .root {
        container-type: inline-size;
      }
      .card {
        position: relative;
        display: grid;
        gap: 18px;
        margin: 0;
        padding: 26px;
        overflow: hidden;
      }
      .card.plain {
        padding: 0;
        overflow: visible;
      }
      .stars {
        display: flex;
        gap: 3px;
      }
      .stars svg {
        width: 18px;
        height: 18px;
        fill: var(--g-a);
        transform: scale(1);
        transition:
          opacity 0.3s linear,
          transform 0.6s var(--g-spring);
        transition-delay: calc(0.25s + var(--i) * 80ms);
      }
      .stars svg.off {
        fill: var(--g-fill2);
      }
      .nd-wait .stars svg {
        opacity: 0;
        transform: scale(0.3) rotate(-30deg);
      }
      .words {
        position: relative;
        margin: 0;
        font-size: 19px;
        font-weight: 520;
        line-height: 1.5;
        letter-spacing: -0.012em;
        text-wrap: pretty;
      }
      .by {
        --nd-delay: 0.18s;
      }
      @container (max-width: 340px) {
        .card:not(.plain) {
          padding: 20px;
        }
        .words {
          font-size: 17px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);

    const quote = givenText(props.quote);
    const name = givenText(props.author);
    const line = givenText(props.line);
    const rating = props.rating;

    return (
      <div class={rootClass(props.theme, seen, "root")} ref={root}>
        <figure class={cx("card", props.plain ? "plain" : "nd-tile")} part={part("card")}>
          {rating === 0 ? null : (
            <div class="stars" role="img" aria-label={t("stars", { count: rating })}>
              {[1, 2, 3, 4, 5].map((star) => (
                <svg
                  key={star}
                  class={cx(star > rating && "off")}
                  viewBox="0 0 16 16"
                  style={{ "--i": String(star - 1) }}
                  aria-hidden="true"
                >
                  <path d={GLYPH_PATHS.star} />
                </svg>
              ))}
            </div>
          )}
          <blockquote class="words nd-rise" part={part("quote")}>
            {quote}
          </blockquote>
          {name === undefined ? null : (
            <figcaption class="by nd-rise" part={part("author")}>
              <nd-user-avatar
                exportparts={EXPORT_PARTS["nd-user-avatar"]}
                person={name}
                line={line}
                image={props.image}
                showName
                locale={locale}
              >
                {name}
              </nd-user-avatar>
            </figcaption>
          )}
        </figure>
      </div>
    );
  },
});
