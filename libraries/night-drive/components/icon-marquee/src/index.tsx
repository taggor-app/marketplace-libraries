/**
 * Icon marquee (`nd-icon-marquee`): two rows of pills (a small glyph and a word) that
 * drift in opposite directions between faded edges.
 *
 * - a loop with no hole: each row is repeated to a full width and doubled, and travels exactly
 *   its own width;
 * - movement only while the component is on screen (`useVisible`), paused while the pointer or
 *   the focus is on it, and a pause button for the keyboard and for touch (WCAG 2.2.2);
 * - a pill that lifts under the pointer while its icon fills with the accent and tilts;
 * - one real list for assistive technology (the repeats are hidden from it);
 * - under `prefers-reduced-motion`, or where the page cannot tell what is on screen, the pills
 *   stand still, wrapped into centered rows;
 * - built from other Night Drive components: the pause control is an `nd-icon-button`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { Glyph, GLYPH_NAMES } from "../../../shared/glyphs";
import { textsProp, useTexts } from "../../../shared/wording";
import { prefersReducedMotion, useSeen, useVisible } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { IMAGE_FIELDS, LINK_FIELD, Picture, pictureStyles } from "../../../shared/picture";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { DEFAULT_GLYPHS, filled, loopSeconds, MIN_ROW_PX, splitRows } from "./marquee";
import type { Pill, RowPill } from "./marquee";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-icon-marquee",
  tag: "nd-icon-marquee",
  title: "Icon marquee",
  description:
    "Two rows of pills with small SVG icons that drift in opposite directions between faded edges, only while on screen, and pause on hover and focus.",
  props: {
    items: prop.array({
      description:
        "The pills, in the site's language: a word with one of the built-in icons or an image (a logo); link makes the pill a link.",
      items: {
        type: "object",
        fields: {
          label: { type: "string", minLength: 1, maxLength: 30 },
          icon: { type: "enum", values: [...GLYPH_NAMES] },
          image: IMAGE_FIELDS.image,
          link: LINK_FIELD,
        },
        required: ["label"],
      },
      minItems: 2,
      maxItems: 24,
    }),
    speed: prop.number({
      min: 5,
      max: 400,
      default: 40,
      description: "How fast the rows drift, in pixels per second.",
    }),
    label: prop.string({
      maxLength: 80,
      description: "What the list is about, read by screen readers only (it shows nowhere).",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    pill: { description: "Each pill." },
    button: { description: "The pause button." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    pictureStyles,
    css`
      .root {
        --gap: 10px;
        --s: 40s;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 12px;
        width: 100%;
        max-width: 900px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .rows {
        display: grid;
        gap: var(--gap);
        min-width: 0;
        padding-block: 6px;
        overflow: hidden;
        -webkit-mask-image: linear-gradient(
          90deg,
          transparent,
          #000000 12%,
          #000000 88%,
          transparent
        );
        mask-image: linear-gradient(90deg, transparent, #000000 12%, #000000 88%, transparent);
      }
      .row {
        display: flex;
        width: max-content;
        animation: drift var(--s) linear infinite;
        animation-play-state: paused;
        transition:
          opacity 0.6s var(--g-out),
          translate 1.1s var(--g-out);
      }
      .row.back {
        animation-direction: reverse;
      }
      .nd-wait .row {
        opacity: 0;
        translate: 60px 0;
      }
      .nd-wait .row.back {
        translate: -60px 0;
      }
      .root.run .row {
        animation-play-state: running;
      }
      .root.run:hover .row,
      .root.run:focus-within .row {
        animation-play-state: paused;
      }
      @keyframes drift {
        from {
          transform: translateX(0);
        }
        to {
          transform: translateX(-50%);
        }
      }
      .set {
        display: flex;
        gap: var(--gap);
        margin: 0;
        padding: 0 var(--gap) 0 0;
        list-style: none;
      }
      .pill {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        height: 44px;
        padding: 0 17px 0 9px;
        font-size: 14.5px;
        font-weight: 600;
        letter-spacing: -0.005em;
        white-space: nowrap;
        color: var(--g-ink);
        border-radius: 999px;
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        transition:
          transform 0.5s var(--g-spring),
          background-color 0.25s linear,
          box-shadow 0.25s linear;
      }
      .pill:hover {
        transform: translateY(-3px);
        background-color: color-mix(in oklab, var(--g-a) 9%, var(--g-fill));
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-a) 40%, var(--g-line));
      }
      .ico {
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        color: var(--g-a-text);
        background-color: var(--g-a-soft);
        transition:
          transform 0.6s var(--g-spring),
          background-color 0.25s linear,
          color 0.25s linear;
      }
      .pill:hover .ico {
        color: var(--g-on-a);
        background-color: var(--g-a);
        transform: rotate(-14deg) scale(1.12);
      }
      .slot {
        display: flex;
      }
      a.pill {
        text-decoration: none;
      }
      a.pill:focus-visible {
        outline: 2px solid var(--g-a);
        outline-offset: 2px;
      }
      .logo .nd-pic {
        width: 18px;
        height: 18px;
        object-fit: contain;
      }
      .ico svg {
        width: 15px;
        height: 15px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      /* The pause control: a quiet round button at the end of the rows. */
      .toggle {
        transition: opacity 0.5s 0.5s linear;
      }
      .nd-wait .toggle {
        opacity: 0;
      }
      .root.still {
        grid-template-columns: minmax(0, 1fr);
      }
      /* Standing still: no loop, no fade, the pills wrap into centered rows. */
      .root.still .rows {
        overflow: visible;
        -webkit-mask-image: none;
        mask-image: none;
      }
      .root.still .set {
        flex-wrap: wrap;
        justify-content: center;
        padding: 0;
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const visible = useVisible(root);
    const [paused, setPaused] = useState(false);
    // Where a loop can never start (reduced motion, no observer) the pills are laid out to be read.
    const [still] = useState(
      () => typeof IntersectionObserver === "undefined" || prefersReducedMotion(),
    );

    const pills: readonly Pill[] = props.items ?? [];
    const label = givenText(props.label);

    const pill = (item: RowPill, at: number, hidden: boolean) => {
      const image = item.image;
      const link = item.link;
      const repeat = hidden || item.copy;
      const inside = (
        <>
          <span class={cx("ico", image !== undefined && "logo")}>
            {image === undefined ? (
              <Glyph name={item.icon ?? DEFAULT_GLYPHS[at % DEFAULT_GLYPHS.length] ?? "spark"} />
            ) : (
              <Picture src={image} />
            )}
          </span>
          {item.label}
        </>
      );
      return (
        <li class="slot" key={at} aria-hidden={repeat ? "true" : undefined}>
          {link === undefined ? (
            <span class="pill" part={part("pill")}>
              {inside}
            </span>
          ) : (
            // A repeat only fills the loop: the keyboard reaches each link once.
            <a class="pill" part={part("pill")} href={link} tabIndex={repeat ? -1 : undefined}>
              {inside}
            </a>
          )}
        </li>
      );
    };

    // Nothing to show until the page gives its content.
    if (pills.length === 0) return <div class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <div
        class={rootClass(props.theme, seen, "root", still ? "still" : visible && !paused && "run")}
        ref={root}
      >
        {still ? (
          <div class="rows">
            <ul class="set" aria-label={label}>
              {pills.map((item, at) => pill({ ...item, copy: false }, at, false))}
            </ul>
          </div>
        ) : (
          <div class="rows" role={label === undefined ? undefined : "group"} aria-label={label}>
            {splitRows(pills).map((row, line) => {
              // A single pill is dealt to both rows: the second one is then only decoration.
              const twin = line === 1 && pills.length < 2;
              const long = filled(row, MIN_ROW_PX);
              return (
                <div
                  class={line === 0 ? "row" : "row back"}
                  key={line}
                  style={{ "--s": `${String(loopSeconds(long, props.speed))}s` }}
                >
                  <ul class="set" aria-hidden={twin ? "true" : undefined}>
                    {long.map((item, at) => pill(item, at, twin))}
                  </ul>
                  <ul class="set" aria-hidden="true">
                    {long.map((item, at) => pill(item, at, true))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
        {still ? null : (
          <nd-icon-button
            exportparts={EXPORT_PARTS["nd-icon-button"]}
            class="toggle"
            part={part("button")}
            variant="outline"
            icon={paused ? "play" : "pause"}
            label={paused ? t("play") : t("pause")}
            locale={locale}
            {...on("nd-icon-button:press", () => {
              setPaused(!paused);
            })}
          >
            {paused ? t("play") : t("pause")}
          </nd-icon-button>
        )}
      </div>
    );
  },
});
