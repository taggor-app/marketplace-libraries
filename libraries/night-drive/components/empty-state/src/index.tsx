/**
 * Empty state (`nd-empty-state`): what a page shows when there is nothing to show.
 *
 * - three scenes drawn in SVG in code (`search`: nothing found, `inbox`: all done, `offline`: no
 *   connection), colored only by the design tokens, so they follow the theme and the accent;
 * - a scene that assembles itself on first sight (the pieces land one after the other with a
 *   spring, a line draws) and stirs again while the pointer is over the component: the pieces
 *   float for two rounds and the line draws once more;
 * - a title, a text and one button, all replaceable; the `press` event tells the page which
 *   scene the button belongs to;
 * - an illustration hidden from assistive technology (the title and the text say it all); under
 *   `prefers-reduced-motion` the scene is simply there;
 * - built from other Night Drive components: the button is an `nd-button`.
 */
import { defineTaggorComponent, prop, useLocale } from "@taggor/component";
import { useRef } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css } from "../../../shared/css";
import { on } from "../../../shared/events";
import { useSeen } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { ALT_PROP, IMAGE_PROP, Picture, pictureStyles } from "../../../shared/picture";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { signalArc, sparkle, VARIANTS } from "./scene";
import type { Variant } from "./scene";

/** A piece of a scene that lands `order` steps after the first and floats on hover. */
const piece = (order: number, drift = 1) => ({
  class: "piece",
  style: { "--i": String(order), "--drift": String(drift) },
});

/** The scene of each variant, on a 200 by 150 grid. */
const SCENES: Readonly<Record<Variant, () => preact.JSX.Element>> = {
  search: () => (
    <>
      <g {...piece(1, -1)}>
        <g transform="rotate(-7 66 62)">
          <rect class="card" x="26" y="38" width="80" height="48" rx="10" />
          <rect class="bar" x="38" y="50" width="34" height="6" rx="3" />
          <rect class="bar dim" x="38" y="62" width="54" height="5" rx="2.5" />
          <rect class="bar dim" x="38" y="72" width="40" height="5" rx="2.5" />
        </g>
      </g>
      <g {...piece(2, 1)}>
        <g transform="rotate(6 136 96)">
          <rect class="card" x="100" y="74" width="74" height="44" rx="10" />
          <rect class="bar" x="112" y="86" width="28" height="6" rx="3" />
          <rect class="bar dim" x="112" y="98" width="48" height="5" rx="2.5" />
        </g>
      </g>
      <path class="line" d="M24 126C44 108 62 132 84 116S112 110 120 96" pathLength={100} />
      <g {...piece(3, -0.6)}>
        <path class="handle" d="M123 91l22 22" />
        <circle class="lens" cx="106" cy="72" r="25" />
        <path class="shine" d="M92 66a15 15 0 0 1 12-10" />
      </g>
      <path {...piece(4, 1.4)} class="piece spark" d={sparkle(158, 44, 9)} />
      <path {...piece(5, -1.2)} class="piece spark soft" d={sparkle(40, 108, 6)} />
    </>
  ),
  inbox: () => (
    <>
      <g {...piece(1, 0.6)}>
        <path
          class="card"
          d="M52 82l14-30a8 8 0 0 1 7.2-4.6h53.6a8 8 0 0 1 7.2 4.6l14 30v28a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10Z"
        />
        <path
          class="stroke"
          d="M52 84h28a6 6 0 0 1 6 6 6 6 0 0 0 6 6h16a6 6 0 0 0 6-6 6 6 0 0 1 6-6h28"
        />
      </g>
      <path class="line" d="M30 118C48 124 40 96 58 100" pathLength={100} />
      <g {...piece(2, -1)}>
        <circle class="seal" cx="100" cy="46" r="21" />
        <path class="check" d="M90.5 46.5l6.5 6.5 13-14" pathLength={100} />
      </g>
      <path {...piece(3, 1.4)} class="piece spark" d={sparkle(150, 40, 9)} />
      <path {...piece(4, -1.2)} class="piece spark soft" d={sparkle(46, 52, 7)} />
      <path {...piece(5, 1)} class="piece spark soft" d={sparkle(164, 92, 5)} />
    </>
  ),
  offline: () => (
    <>
      <g {...piece(1, -0.8)}>
        <path class="card" d="M70 92a20 20 0 0 1-2-39.9 28 28 0 0 1 53.6-5.6A23 23 0 0 1 134 92Z" />
      </g>
      <g {...piece(2, 0.6)}>
        <path class="stroke" d={signalArc(100, 128, 30)} />
        <path class="stroke" d={signalArc(100, 128, 19)} />
        <circle class="dot" cx="100" cy="124" r="4.5" />
      </g>
      <path class="line bold" d="M72 132l56-36" pathLength={100} />
      <path {...piece(3, 1.4)} class="piece spark" d={sparkle(156, 38, 8)} />
      <path {...piece(4, -1.2)} class="piece spark soft" d={sparkle(44, 112, 6)} />
    </>
  ),
};

export default defineTaggorComponent({
  name: "nd-empty-state",
  tag: "nd-empty-state",
  title: "Empty state",
  description:
    "An empty state with a small SVG scene that assembles itself on first sight and floats on hover, a title, a text and an action button.",
  props: {
    variant: prop.enum({
      values: [...VARIANTS],
      default: "search",
      description:
        "The scene: search (nothing found), inbox (all done) or offline (no connection).",
    }),
    heading: prop.string({
      maxLength: 80,
      description: "The title; replaces the scene's default.",
    }),
    text: prop.string({ maxLength: 200, description: "The text; replaces the scene's default." }),
    cta: prop.string({
      maxLength: 30,
      description: "The button's text; replaces the scene's default.",
    }),
    link: prop.url({ description: "Makes the button a link to this address." }),
    image: IMAGE_PROP,
    alt: ALT_PROP,
    level: levelProp(3),
    theme: THEME_PROP,
  },
  events: {
    press: {
      description: "The visitor pressed the button.",
      detail: {
        type: "object",
        fields: { variant: { type: "enum", values: [...VARIANTS] } },
        required: ["variant"],
      },
    },
  },
  parts: {
    art: { description: "The SVG scene." },
    title: { description: "The title." },
    text: { description: "The text." },
    button: { description: "The button." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    pictureStyles,
    css`
      .root {
        --nd-rise: 12px;
        --nd-delay: 0.5s;
        --i: 0;
        --drift: 1;
        display: grid;
        justify-items: center;
        gap: 6px;
        width: 100%;
        max-width: 360px;
        margin-inline: auto;
        padding: 4px 8px 14px;
        text-align: center;
        container-type: inline-size;
      }
      .art {
        display: block;
        width: min(100%, 232px);
        height: auto;
        overflow: visible;
        margin-bottom: 6px;
      }
      .shot {
        aspect-ratio: 4 / 3;
        overflow: hidden;
        margin-bottom: 14px;
        border-radius: var(--g-r2);
      }
      .blob {
        fill: var(--g-a-soft);
        transform-origin: 100px 84px;
        transition:
          transform 1s var(--g-spring),
          opacity 0.5s linear;
      }
      .nd-wait .blob {
        opacity: 0;
        transform: scale(0.5);
      }
      /* A piece lands with the spring, in order; on hover it floats for two rounds. */
      .piece {
        transform-box: fill-box;
        transform-origin: 50% 50%;
        transition:
          opacity 0.4s linear,
          transform 0.9s var(--g-spring);
        transition-delay: calc(var(--i) * 110ms + 120ms);
      }
      .nd-wait .piece {
        opacity: 0;
        transform: translateY(18px) scale(0.7);
      }
      .root:hover .piece {
        animation: float 2.6s ease-in-out 2;
        animation-delay: calc(var(--i) * 90ms);
      }
      @keyframes float {
        0%,
        100% {
          transform: translate(0, 0) rotate(0deg);
        }
        50% {
          transform: translate(calc(var(--drift) * 2px), calc(var(--drift) * -6px))
            rotate(calc(var(--drift) * 3deg));
        }
      }
      .card {
        fill: var(--g-raise);
        stroke: var(--g-line);
        stroke-width: 1.5;
        filter: drop-shadow(0 6px 10px color-mix(in oklab, #000000 14%, transparent));
      }
      .bar {
        fill: var(--g-ink3);
      }
      .bar.dim {
        fill: var(--g-fill2);
      }
      .stroke {
        fill: none;
        stroke: var(--g-ink3);
        stroke-width: 5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .card + .stroke {
        stroke: var(--g-line);
        stroke-width: 2;
      }
      .dot {
        fill: var(--g-ink3);
      }
      .lens {
        fill: color-mix(in oklab, var(--g-raise) 72%, transparent);
        stroke: var(--g-ink);
        stroke-width: 5;
      }
      .handle {
        fill: none;
        stroke: var(--g-a);
        stroke-width: 8;
        stroke-linecap: round;
      }
      .shine {
        fill: none;
        stroke: var(--g-ink3);
        stroke-width: 3;
        stroke-linecap: round;
      }
      .seal {
        fill: var(--g-a);
        filter: drop-shadow(0 8px 12px var(--g-a-glow));
      }
      .check {
        fill: none;
        stroke: var(--g-on-a);
        stroke-width: 4.5;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-dasharray: 100;
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.6s var(--g-out);
        transition-delay: 0.75s;
      }
      .nd-wait .check {
        stroke-dashoffset: 100;
      }
      .spark {
        fill: var(--g-a);
      }
      .spark.soft {
        fill: var(--g-a-glow);
      }
      .line {
        fill: none;
        stroke: var(--g-a-text);
        stroke-width: 2.5;
        stroke-linecap: round;
        stroke-dasharray: 100;
        stroke-dashoffset: 0;
        opacity: 0.8;
        transition: stroke-dashoffset 1.1s var(--g-out);
        transition-delay: 0.55s;
      }
      .line.bold {
        stroke: var(--g-a);
        stroke-width: 6;
        opacity: 1;
      }
      .nd-wait .line {
        stroke-dashoffset: 100;
      }
      .root:hover .line {
        animation: draw 1.2s var(--g-out) 1;
      }
      @keyframes draw {
        from {
          stroke-dashoffset: 100;
        }
        to {
          stroke-dashoffset: 0;
        }
      }
      .title {
        margin: 0;
        font-size: 20px;
        font-weight: 680;
        letter-spacing: -0.02em;
        line-height: 1.25;
        text-wrap: balance;
      }
      .text {
        max-width: 30ch;
        margin: 0;
        font-size: 14.5px;
        line-height: 1.5;
        color: var(--g-ink2);
        text-wrap: balance;
      }
      .act {
        margin-top: 14px;
      }
    `,
  ],
  render: (props, context) => {
    const { locale } = useLocale(context);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const scene = SCENES[props.variant];

    const heading = givenText(props.heading);
    const text = givenText(props.text);
    const cta = givenText(props.cta);
    return (
      <div class={rootClass(props.theme, seen, "root")} ref={root}>
        {props.image === undefined ? (
          <svg class="art" part={part("art")} viewBox="0 0 200 150" aria-hidden="true">
            <ellipse class="blob" cx="100" cy="84" rx="82" ry="56" />
            {scene()}
          </svg>
        ) : (
          <div class="art shot" part={part("art")}>
            <Picture src={props.image} alt={props.alt} />
          </div>
        )}
        {heading === undefined ? null : (
          <Heading level={props.level} class="title nd-rise" part={part("title")}>
            {heading}
          </Heading>
        )}
        {text === undefined ? null : (
          <p class="text nd-rise" part={part("text")} style={{ "--nd-i": 1 }}>
            {text}
          </p>
        )}
        {cta === undefined ? null : (
          <div class="act nd-rise" style={{ "--nd-i": 2 }}>
            <nd-button
              exportparts={EXPORT_PARTS["nd-button"]}
              part={part("button")}
              label={cta}
              icon={props.variant === "search" ? "close" : "refresh"}
              iconSide="start"
              link={props.link}
              locale={locale}
              {...on("nd-button:press", () => {
                emit("press", { variant: props.variant });
              })}
            >
              {cta}
            </nd-button>
          </div>
        )}
      </div>
    );
  },
});
