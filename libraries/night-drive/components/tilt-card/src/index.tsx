/**
 * Tilt card (`nd-tilt-card`): a card that leans in 3D toward the pointer.
 *
 * - a lean of a few degrees that follows the mouse, with a glare and a lit edge that move across
 *   the card and a spring that brings it back flat when the pointer leaves;
 * - inner layers at different depths (the three layers of a drawing made in SVG in code, the
 *   chip, the title) that shift by different amounts, so the card has parallax;
 * - on a touch screen, one gentle lean on first sight instead (there is no pointer to follow);
 * - the whole card is one control: a link with `link`, else a button (the heading stays a
 *   heading: a button stretched over the card takes the press); keyboard focus shows it flat with
 *   the focus ring, and a press emits `press`;
 * - a press pushes the card in where it lands: the spot sinks a little further and springs back;
 * - `tilt` sets how far it leans, from flat to a strong lean, and `glare` how bright the white
 *   light that follows the pointer is, down to none;
 * - the pose written straight to CSS variables of the card's own element (no render per pointer
 *   move), and the flat card with no motion under `prefers-reduced-motion`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { Icon, iconStyles } from "../../../shared/icons";
import { prefersReducedMotion, useSeen } from "../../../shared/motion";
import { ALT_PROP, IMAGE_PROP, Picture, pictureStyles } from "../../../shared/picture";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { ARTS, FLAT, MAX_TILT, tiltOf, tiltVars } from "./tilt";
import type { Art } from "./tilt";

/**
 * The drawings, each in three layers from the farthest (`d1`) to the nearest (`d3`), on a 320 by
 * 200 view box that the art window crops a little, so a shifted layer never shows its edge.
 */
const ART: Readonly<Record<Art, ComponentChildren>> = {
  peaks: (
    <>
      <g class="l d1">
        <circle class="f-soft" cx="214" cy="76" r="54" />
        <circle class="f-a" cx="214" cy="76" r="27" />
        <circle class="f-dim" cx="62" cy="48" r="2" />
        <circle class="f-dim" cx="118" cy="30" r="1.5" />
        <circle class="f-dim" cx="286" cy="36" r="2" />
      </g>
      <path class="l d2 f-far" d="M-30 230 34 118l34 30 60-70 62 76 42-46 118 122Z" />
      <path class="l d3 f-near" d="M-30 240 62 142l42 34 70-64 78 80 46-34 62 82Z" />
    </>
  ),
  orbit: (
    <>
      <g class="l d1">
        <circle class="f-dim" cx="48" cy="44" r="2" />
        <circle class="f-dim" cx="270" cy="52" r="1.5" />
        <circle class="f-dim" cx="92" cy="168" r="1.5" />
        <circle class="f-dim" cx="246" cy="160" r="2" />
        <ellipse
          class="s-line"
          cx="160"
          cy="100"
          rx="118"
          ry="34"
          transform="rotate(-16 160 100)"
        />
      </g>
      <g class="l d2">
        <circle class="f-soft" cx="160" cy="100" r="64" />
        <circle fill="url(#ball)" cx="160" cy="100" r="42" />
      </g>
      <g class="l d3">
        <path class="s-a" d="M46.6 132.5A118 34 -16 0 0 273.4 67.5" />
        <circle class="f-moon" cx="253" cy="96" r="9" />
      </g>
    </>
  ),
  waves: (
    <>
      <g class="l d1">
        <circle class="f-soft" cx="232" cy="66" r="50" />
        <circle class="f-a" cx="232" cy="66" r="24" />
      </g>
      <path class="l d2 f-far" d="M-30 118c50-22 96 22 150 0s104-22 160 0 70 12 70 12v110H-30Z" />
      <g class="l d3">
        <path class="f-glow" d="M-30 146c56-24 104 24 162 0s110-24 168 0 50 8 50 8v90H-30Z" />
        <path class="f-near" d="M-30 174c52-20 98 20 152 0s108-20 164 0 64 10 64 10v60H-30Z" />
      </g>
    </>
  ),
  layers: (
    <>
      <rect class="l d1 f-far" x="54" y="30" width="176" height="108" rx="14" />
      <g class="l d2">
        <rect class="f-glow" x="74" y="50" width="176" height="108" rx="14" />
      </g>
      <g class="l d3">
        <rect class="f-near" x="96" y="72" width="176" height="108" rx="14" />
        <circle class="f-moon" cx="122" cy="98" r="10" />
        <rect class="f-moon" x="142" y="90" width="78" height="7" rx="3.5" />
        <rect class="f-moon half" x="142" y="103" width="46" height="6" rx="3" />
        <rect class="f-moon half" x="112" y="128" width="144" height="6" rx="3" />
        <rect class="f-moon half" x="112" y="142" width="98" height="6" rx="3" />
      </g>
    </>
  ),
};

export default defineTaggorComponent({
  name: "nd-tilt-card",
  tag: "nd-tilt-card",
  title: "Tilt card",
  description:
    "A card that leans in 3D toward the pointer, with a moving glare and inner layers that shift at different depths.",
  props: {
    heading: prop.string({
      maxLength: 60,
      description: "The card's title.",
    }),
    text: prop.string({
      maxLength: 160,
      description: "The text under the title.",
    }),
    badge: prop.string({
      maxLength: 24,
      description: "The small chip over the drawing; an empty text hides it.",
    }),
    art: prop.enum({
      values: [...ARTS],
      default: "peaks",
      description:
        "The built-in drawing, when the page gives no image: mountains, a planet, waves or stacked layers.",
    }),
    image: IMAGE_PROP,
    alt: ALT_PROP,
    link: prop.url({ description: "Makes the whole card a link to this address." }),
    tilt: prop.number({
      min: 0,
      max: 20,
      default: MAX_TILT,
      description: "How far the card leans at its edges, in degrees; 0 keeps it flat.",
    }),
    glare: prop.number({
      min: 0,
      max: 100,
      default: 100,
      description:
        "How bright the white light that follows the pointer is, in percent; 0 removes it.",
    }),
    level: levelProp(3),
    theme: THEME_PROP,
  },
  events: {
    press: {
      description: "The visitor pressed the card (with link, as the link is followed).",
      detail: { type: "object", fields: {} },
    },
  },
  parts: {
    card: { description: "The card." },
    art: { description: "The window with the drawing." },
    title: { description: "The title." },
  },
  cssVars: { ...ND_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    pictureStyles,
    iconStyles,
    css`
      .root {
        width: 100%;
        max-width: 364px;
        margin-inline: auto;
        padding: 20px;
        container-type: inline-size;
      }
      .stage {
        --rx: 0deg;
        --ry: 0deg;
        --px: 0;
        --py: 0;
        --mx: 50%;
        --my: 50%;
        --d: 0;
        --ease: 0.9s var(--g-spring);
      }
      .stage.live {
        --ease: 0.16s var(--g-out);
      }
      /* A press: the spot under it sinks further in, quickly, then the spring brings it back. */
      .stage.pushed {
        --ease: 0.12s var(--g-out);
      }
      .card {
        position: relative;
        display: grid;
        gap: 14px;
        padding: 12px 12px 18px;
        color: inherit;
        text-decoration: none;
        --push: 0;
        transform: perspective(900px) rotateX(calc(var(--rx) * (1 + var(--push) * 0.12)))
          rotateY(calc(var(--ry) * (1 + var(--push) * 0.12))) scale(calc(1 - var(--push) * 0.006));
        transition:
          transform var(--ease),
          opacity 0.5s var(--g-out),
          box-shadow 0.4s var(--g-out),
          background-color 0.3s linear;
      }
      .stage.live .card {
        background-color: var(--g-fill2);
        box-shadow:
          inset 0 0 0 1px var(--g-line),
          calc(var(--px) * -6px) calc(10px - var(--py) * 4px) 16px -10px
            color-mix(in oklab, #000000 50%, transparent);
      }
      .nd-wait .card {
        opacity: 0;
        transform: perspective(900px) translateY(26px) rotateX(16deg);
      }
      .stage.pushed .card {
        --push: 1;
      }
      .card:focus-visible,
      .card:has(.hit:focus-visible) {
        transform: none;
        outline: 2px solid var(--g-a-text);
        outline-offset: 4px;
      }
      /* The button of a card without a link: over the whole card, with nothing of its own to show. */
      .hit {
        position: absolute;
        inset: 0;
        z-index: 2;
        padding: 0;
        border: 0;
        border-radius: inherit;
        background: transparent;
        cursor: pointer;
      }
      .hit:focus-visible {
        outline: none;
      }
      .stage.lean .card {
        animation: lean 2s var(--g-out) 0.5s 1;
      }
      .stage.lean .glare {
        animation: pass 2s var(--g-out) 0.5s 1;
      }
      @keyframes lean {
        0%,
        100% {
          transform: perspective(900px) rotateX(0deg) rotateY(0deg);
        }
        30% {
          transform: perspective(900px) rotateX(7deg) rotateY(-9deg);
        }
        65% {
          transform: perspective(900px) rotateX(-4deg) rotateY(7deg);
        }
      }
      @keyframes pass {
        0%,
        100% {
          opacity: 0;
        }
        30%,
        65% {
          opacity: var(--glare, 1);
        }
      }
      .art {
        position: relative;
        aspect-ratio: 16 / 10;
        overflow: hidden;
        border-radius: var(--g-r2);
        background-color: var(--g-fill);
        background-image: linear-gradient(165deg, var(--g-a-soft), transparent 70%);
        box-shadow: inset 0 0 0 1px var(--g-line);
      }
      .art svg {
        position: absolute;
        inset: -6%;
        display: block;
        width: 112%;
        height: 112%;
      }
      /* A picture of the page sits a little larger than its window, so the tilt can shift it. */
      .photo {
        --d: -6;
        position: absolute;
        inset: -6%;
        width: 112%;
        height: 112%;
      }
      .l {
        transform: translate(calc(var(--px) * var(--d) * 1px), calc(var(--py) * var(--d) * 1px));
        transition: transform var(--ease);
      }
      .l.d1 {
        --d: -5;
      }
      .l.d2 {
        --d: 5;
      }
      .l.d3 {
        --d: 13;
      }
      .tag.l {
        --d: 9;
      }
      .title.l {
        --d: 5;
      }
      .text.l {
        --d: 2.5;
      }
      .f-a {
        fill: var(--g-a);
      }
      .f-soft {
        fill: var(--g-a-soft);
      }
      .f-glow {
        fill: var(--g-a-glow);
      }
      .f-dim {
        fill: var(--g-ink3);
      }
      .f-far {
        fill: color-mix(in oklab, var(--g-ink) 16%, transparent);
      }
      .f-near {
        fill: color-mix(in oklab, var(--g-a) 52%, var(--g-raise));
      }
      .f-moon {
        fill: var(--g-raise);
      }
      .f-moon.half {
        opacity: 0.55;
      }
      .s-line {
        fill: none;
        stroke: var(--g-ink3);
        stroke-width: 1.5;
      }
      .s-a {
        fill: none;
        stroke: var(--g-a);
        stroke-width: 2.5;
        stroke-linecap: round;
      }
      .ball-a {
        stop-color: color-mix(in oklab, var(--g-a) 45%, var(--g-raise));
      }
      .ball-b {
        stop-color: var(--g-a);
      }
      .tag {
        position: absolute;
        inset: 22px auto auto 22px;
        color: var(--g-on-a);
        background-color: var(--g-a);
        box-shadow: 0 6px 14px -8px var(--g-a-glow);
      }
      .copy {
        display: grid;
        gap: 6px;
        padding-inline: 6px;
      }
      .title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 20px;
        letter-spacing: -0.02em;
        line-height: 1.2;
      }
      .text {
        margin: 0;
        font-size: 14px;
        color: var(--g-ink2);
      }
      .go {
        flex: none;
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        color: var(--g-a-text);
        background-color: var(--g-a-soft);
        transition:
          transform 0.45s var(--g-spring),
          background-color 0.25s linear,
          color 0.25s linear;
      }
      .go .nd-icon {
        font-size: 14px;
      }
      .card:hover .go,
      .card:focus-visible .go {
        transform: translateX(3px) rotate(-45deg);
        color: var(--g-on-a);
        background-color: var(--g-a);
      }
      .glare {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background-image: radial-gradient(
          circle at var(--mx) var(--my),
          light-dark(
            color-mix(in oklab, #ffffff 58%, transparent),
            color-mix(in oklab, #ffffff 17%, transparent)
          ),
          transparent 56%
        );
        opacity: 0;
        transition: opacity 0.45s var(--g-out);
        pointer-events: none;
      }
      .edge {
        position: absolute;
        inset: 0;
        padding: 1.5px;
        border-radius: inherit;
        background-image: radial-gradient(
          240px circle at var(--mx) var(--my),
          var(--g-a),
          transparent 70%
        );
        -webkit-mask:
          linear-gradient(#000000 0 0) content-box,
          linear-gradient(#000000 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        opacity: 0;
        transition: opacity 0.45s var(--g-out);
        pointer-events: none;
      }
      .stage.live .glare {
        opacity: var(--glare, 1);
      }
      .stage.live .edge {
        opacity: 1;
      }
      @container (max-width: 250px) {
        .title {
          font-size: 16px;
        }
        .text {
          font-size: 13px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const [live, setLive] = useState(false);
    const [pushed, setPushed] = useState(false);
    // Decided once: a touch screen has no pointer to follow, so the card leans once by itself.
    const touch = useRef(
      typeof matchMedia === "function" &&
        matchMedia("(hover: none)").matches &&
        !prefersReducedMotion(),
    );
    const quiet = useRef(prefersReducedMotion());

    const pose = (stage: HTMLElement, tilt: typeof FLAT) => {
      for (const [name, value] of tiltVars(tilt)) stage.style.setProperty(name, value);
    };
    const follow = (event: PointerEvent) => {
      if (quiet.current || event.pointerType === "touch") return;
      const stage = event.currentTarget as HTMLElement;
      pose(stage, tiltOf(event.clientX, event.clientY, stage.getBoundingClientRect(), props.tilt));
      if (!live) setLive(true);
    };
    const rest = (event: PointerEvent) => {
      pose(event.currentTarget as HTMLElement, FLAT);
      setLive(false);
      setPushed(false);
    };
    // A press pushes the card in where it lands; a touch, which has no lean to follow, leans
    // toward the spot only while it is down.
    const push = (event: PointerEvent) => {
      if (quiet.current) return;
      const stage = event.currentTarget as HTMLElement;
      pose(stage, tiltOf(event.clientX, event.clientY, stage.getBoundingClientRect(), props.tilt));
      setPushed(true);
    };
    const release = (event: PointerEvent) => {
      setPushed(false);
      if (event.pointerType === "touch") pose(event.currentTarget as HTMLElement, FLAT);
    };

    const badge = givenText(props.badge);
    const inside = (
      <>
        {props.image === undefined ? (
          <div class="art" part={part("art")} aria-hidden="true">
            <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
              <defs>
                <radialGradient id="ball" cx="0.34" cy="0.3" r="0.8">
                  <stop offset="0" class="ball-a" />
                  <stop offset="1" class="ball-b" />
                </radialGradient>
              </defs>
              {ART[props.art]}
            </svg>
          </div>
        ) : (
          <div class="art" part={part("art")}>
            <Picture src={props.image} alt={props.alt} class="l photo" />
          </div>
        )}
        {badge === undefined ? null : <span class="nd-chip tag l">{badge}</span>}
        <div class="copy">
          <Heading level={props.level} class="nd-title title l" part={part("title")}>
            <span>{givenText(props.heading)}</span>
            {props.link === undefined ? null : (
              <span class="go" aria-hidden="true">
                <Icon name="arrow-right" />
              </span>
            )}
          </Heading>
          <p class="text l">{givenText(props.text)}</p>
        </div>
        <span class="glare" aria-hidden="true" />
        <span class="edge" aria-hidden="true" />
      </>
    );

    return (
      <div
        class={rootClass(props.theme, seen, "root")}
        ref={root}
        style={{ "--glare": String(props.glare / 100) }}
      >
        <div
          class={cx(
            "stage",
            live && "live",
            pushed && "pushed",
            seen && touch.current && props.tilt > 0 && "lean",
          )}
          onPointerMove={follow}
          onPointerLeave={rest}
          onPointerDown={push}
          onPointerUp={release}
          onPointerCancel={release}
        >
          {props.link === undefined ? (
            <article class="nd-tile card" part={part("card")}>
              {inside}
              <button
                type="button"
                class="hit"
                aria-label={givenText(props.heading)}
                onClick={() => {
                  emit("press", {});
                }}
              />
            </article>
          ) : (
            <a
              class="nd-tile card"
              part={part("card")}
              href={props.link}
              onClick={() => {
                emit("press", {});
              }}
            >
              {inside}
            </a>
          )}
        </div>
      </div>
    );
  },
});
