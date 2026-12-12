/**
 * Feature grid (`nd-feature-grid`): a grid of what a product does, one tile per feature.
 *
 * - each tile has a glyph on a tinted disc, a heading and a sentence; the tiles rise one after
 *   the other, a light follows the pointer across a tile and its glyph tilts on hover;
 * - the grid fits as many columns as its own width allows (up to `columns`), so it works in a
 *   full page and in a narrow column alike;
 * - a tile with a `link` gets a "Learn more" link whose arrow slides; the whole tile is its
 *   target.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { Glyph, GLYPH_NAMES } from "../../../shared/glyphs";
import type { GlyphName } from "../../../shared/glyphs";
import { Heading, levelProp } from "../../../shared/heading";
import { Icon, iconStyles } from "../../../shared/icons";
import { followLight, useSeen } from "../../../shared/motion";
import { LINK_FIELD } from "../../../shared/picture";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** A feature of the grid. */
interface Feature {
  readonly title: string;
  readonly text?: string | undefined;
  readonly glyph?: GlyphName | undefined;
  readonly link?: string | undefined;
}

export default defineTaggorComponent({
  name: "nd-feature-grid",
  tag: "nd-feature-grid",
  title: "Feature grid",
  description:
    "A grid of what a product does: each tile has a glyph, a heading and a sentence, rises in turn and lights up under the pointer.",
  props: {
    items: prop.array({
      description: "The features: a title, a sentence, a glyph and, to read more, a link.",
      items: {
        type: "object",
        fields: {
          title: { type: "string", minLength: 1, maxLength: 80 },
          text: { type: "string", maxLength: 240 },
          glyph: { type: "enum", values: [...GLYPH_NAMES] },
          link: LINK_FIELD,
        },
        required: ["title"],
      },
      minItems: 1,
      maxItems: 12,
    }),
    columns: prop.number({
      integer: true,
      min: 1,
      max: 4,
      default: 3,
      description: "The most columns the grid uses; a narrow grid uses fewer.",
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    tile: { description: "Each tile." },
    glyph: { description: "The disc with the glyph." },
    link: { description: "A tile's link." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    iconStyles,
    css`
      .root {
        container-type: inline-size;
      }
      .grid {
        --min: 230px;
        display: grid;
        grid-template-columns: repeat(
          auto-fit,
          minmax(max(var(--min), calc((100% - (var(--cols) - 1) * 14px) / var(--cols))), 1fr)
        );
        gap: 14px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .tile {
        position: relative;
        display: grid;
        align-content: start;
        gap: 8px;
        height: 100%;
        overflow: hidden;
        transition: box-shadow 0.3s linear;
      }
      /* The light that follows the pointer (--mx and --my, set by followLight). */
      .tile::before {
        content: "";
        position: absolute;
        inset: 0;
        background-image: radial-gradient(
          220px circle at var(--mx, 50%) var(--my, 0%),
          var(--g-a-soft),
          transparent 70%
        );
        opacity: 0;
        transition: opacity 0.4s linear;
        pointer-events: none;
      }
      .tile:hover::before {
        opacity: 1;
      }
      .tile:hover {
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-a) 40%, var(--g-line));
      }
      .disc {
        position: relative;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        margin-bottom: 6px;
        border-radius: var(--g-r3);
        background-color: var(--g-a-soft);
        transition: transform 0.6s var(--g-spring);
      }
      .tile:hover .disc {
        transform: rotate(-8deg) scale(1.08);
      }
      .disc svg {
        width: 22px;
        height: 22px;
        fill: none;
        stroke: var(--g-a-text);
        stroke-width: 1.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .h {
        position: relative;
        margin: 0;
        font-size: 17px;
        font-weight: 650;
        line-height: 1.3;
        letter-spacing: -0.015em;
      }
      .text {
        position: relative;
        margin: 0;
        font-size: 15px;
        line-height: 1.55;
        color: var(--g-ink2);
        text-wrap: pretty;
      }
      .more {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        justify-self: start;
        margin-top: 6px;
        font-size: 14px;
        font-weight: 650;
        color: var(--g-a-text);
        text-decoration: none;
      }
      /* The whole tile is the link's target. */
      .more::after {
        content: "";
        position: absolute;
        inset: -400px;
      }
      .more .nd-icon {
        transition: transform 0.5s var(--g-spring);
      }
      .tile:hover .more .nd-icon {
        transform: translateX(calc(4px * var(--nd-dir)));
      }
      .more:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 4px;
        border-radius: 4px;
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);

    const items: readonly Feature[] = props.items ?? [];
    const more = t("more");

    return (
      <div class={rootClass(props.theme, seen, "root")} ref={root}>
        <ul class="grid" style={{ "--cols": String(props.columns) }}>
          {items.map((item, at) => {
            const link = givenText(item.link);
            return (
              <li class="nd-rise" key={at} style={{ "--nd-i": String(at) }}>
                <div class="tile nd-tile" part={part("tile")} onPointerMove={followLight}>
                  <span class="disc" part={part("glyph")}>
                    <Glyph name={item.glyph ?? "spark"} />
                  </span>
                  <Heading level={props.level} class="h">
                    {item.title}
                  </Heading>
                  {givenText(item.text) === undefined ? null : <p class="text">{item.text}</p>}
                  {link === undefined ? null : (
                    <a
                      class="more"
                      part={part("link")}
                      href={link}
                      aria-label={`${more}: ${item.title}`}
                    >
                      {more}
                      <Icon name="arrow-right" />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  },
});
