/**
 * Aurora headline (`nd-aurora-headline`): a hero headline whose last word rotates through a
 * list.
 *
 * - the rotating word set in an accent gradient that flows through the letters, each new word
 *   sliding up and coming into focus while the old one leaves, over an aurora: four soft accent
 *   lights of different sizes that overlap and drift on their own paths behind the text (no
 *   backdrop: the lights fade to nothing inside the component's box);
 * - motion only while the component is on screen (`useVisible`): the rotation, the gradient and the
 *   aurora stop out of view, and the rotation also pauses under the pointer and under focus;
 * - one sentence with every word, once, for a screen reader (the moving words are hidden from it,
 *   so nothing is announced again and again);
 * - a supporting line and one or two buttons, as links with an address or as buttons that emit
 *   `press`;
 * - under `prefers-reduced-motion` the headline rests on its first word;
 * - built from other Night Drive components: the buttons are `nd-button`s.
 */
import { defineTaggorComponent, prop, useLocale } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { useSeen, useVisible } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { cleanWords, FIRST_TURN, nextTurn, sentence, wordState } from "./rotation";
import type { WordState } from "./rotation";

const ALIGNS = ["center", "start"] as const;
const BUTTONS = ["primary", "secondary"] as const;

/** The class of a word: one that waits its turn needs none. */
const wordClass = (state: WordState): string | false => state !== "wait" && state;

export default defineTaggorComponent({
  name: "nd-aurora-headline",
  tag: "nd-aurora-headline",
  title: "Aurora headline",
  description:
    "A hero headline whose last word rotates in a flowing accent gradient, with a supporting line and one or two buttons.",
  props: {
    lead: prop.string({
      maxLength: 60,
      description: "The fixed start of the headline.",
    }),
    words: prop.array({
      description: "The words the end of the headline rotates through.",
      items: { type: "string", minLength: 1, maxLength: 24 },
      minItems: 1,
      maxItems: 8,
    }),
    text: prop.string({
      maxLength: 200,
      description: "The supporting line, under the headline.",
    }),
    primary: prop.string({
      maxLength: 30,
      description: "Text of the main button; without it there is no main button.",
    }),
    secondary: prop.string({
      maxLength: 30,
      description: "Text of the second button; without it there is no second button.",
    }),
    primaryLink: prop.url({ description: "Makes the main button a link to this address." }),
    secondaryLink: prop.url({ description: "Makes the second button a link to this address." }),
    interval: prop.number({
      min: 1200,
      max: 20000,
      default: 2600,
      description: "Milliseconds each word stays on show.",
    }),
    align: prop.enum({
      values: [...ALIGNS],
      default: "center",
      description: "Centered, or aligned to the start of the line.",
    }),
    level: levelProp(2),
    theme: THEME_PROP,
  },
  events: {
    press: {
      description: "The visitor pressed one of the buttons.",
      detail: {
        type: "object",
        fields: { button: { type: "enum", values: [...BUTTONS] } },
        required: ["button"],
      },
    },
  },
  parts: {
    headline: { description: "The headline." },
    word: { description: "The rotating word." },
    text: { description: "The supporting line." },
    primary: { description: "The main button." },
    secondary: { description: "The second button." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      /* The word's colors keep the accent's hue and chroma and only bound its lightness, so the word stays vivid and still reads at display size: at most 0.62 on a light page, at least 0.62 on a dark one. */
      .root {
        --mid: light-dark(
          oklch(from var(--g-a) min(l, 0.6) c h),
          oklch(from var(--g-a) max(l, 0.62) c h)
        );
        --hi: light-dark(
          oklch(from var(--g-a) min(l, 0.62) c calc(h + 10)),
          oklch(from var(--g-a) calc(max(l, 0.62) + 0.12) c calc(h + 10))
        );
        --lo: light-dark(
          oklch(from var(--g-a) calc(min(l, 0.6) - 0.09) c calc(h - 8)),
          oklch(from var(--g-a) max(calc(l - 0.07), 0.6) c calc(h - 8))
        );
        --g1: light-dark(
          color-mix(in oklab, var(--g-a) 19%, transparent),
          color-mix(in oklab, var(--g-a) 36%, transparent)
        );
        --g2: light-dark(
          color-mix(in oklab, var(--hi) 18%, transparent),
          color-mix(in oklab, var(--hi) 30%, transparent)
        );
        --g3: light-dark(
          color-mix(in oklab, var(--lo) 15%, transparent),
          color-mix(in oklab, var(--lo) 40%, transparent)
        );
        position: relative;
        display: grid;
        justify-items: center;
        gap: 18px;
        width: 100%;
        max-width: 880px;
        margin-inline: auto;
        padding-block: 14px;
        text-align: center;
        container-type: inline-size;
      }
      .root.a-start {
        justify-items: start;
        text-align: start;
      }
      /* The sky holds the lights; its mask fades them out before the component's border on every side. */
      .sky {
        position: absolute;
        inset: 0;
        pointer-events: none;
        -webkit-mask-image:
          linear-gradient(90deg, transparent, #000000 16%, #000000 84%, transparent),
          linear-gradient(transparent, #000000 18%, #000000 82%, transparent);
        -webkit-mask-composite: source-in;
        mask-image:
          linear-gradient(90deg, transparent, #000000 16%, #000000 84%, transparent),
          linear-gradient(transparent, #000000 18%, #000000 82%, transparent);
        mask-composite: intersect;
        transition: opacity 1.6s linear;
      }
      .root.a-start .sky {
        inset: 0 30% 0 0;
      }
      .nd-wait .sky {
        opacity: 0;
      }
      .glow {
        position: absolute;
        border-radius: 50%;
        filter: blur(18px);
        animation: d1 13s ease-in-out infinite alternate;
        animation-play-state: paused;
      }
      .glow.g1 {
        inset: 20% auto auto 6%;
        width: 56%;
        height: 40%;
        background-image: radial-gradient(closest-side, var(--g1), transparent);
        transform: rotate(-14deg);
      }
      .glow.g2 {
        inset: 8% auto auto 34%;
        width: 52%;
        height: 36%;
        background-image: radial-gradient(closest-side, var(--g2), transparent);
        transform: rotate(11deg);
        animation-name: d2;
        animation-duration: 17s;
      }
      .glow.g3 {
        inset: 44% auto auto 22%;
        width: 60%;
        height: 38%;
        background-image: radial-gradient(closest-side, var(--g3), transparent);
        transform: rotate(7deg);
        animation-name: d3;
        animation-duration: 21s;
      }
      .glow.g4 {
        inset: 30% auto auto 52%;
        width: 38%;
        height: 46%;
        background-image: radial-gradient(closest-side, var(--g1), transparent);
        transform: rotate(-22deg);
        animation-name: d4;
        animation-duration: 25s;
      }
      @keyframes d1 {
        from {
          transform: translate(-9%, 10%) rotate(-14deg) scale(0.94);
        }
        to {
          transform: translate(10%, -12%) rotate(-5deg) scale(1.1);
        }
      }
      @keyframes d2 {
        from {
          transform: translate(10%, -8%) rotate(11deg) scale(1.1);
        }
        to {
          transform: translate(-12%, 14%) rotate(2deg) scale(0.92);
        }
      }
      @keyframes d3 {
        from {
          transform: translate(-10%, 8%) rotate(7deg) scale(0.92);
        }
        to {
          transform: translate(9%, -14%) rotate(16deg) scale(1.08);
        }
      }
      @keyframes d4 {
        from {
          transform: translate(12%, 10%) rotate(-22deg) scale(1.08);
        }
        to {
          transform: translate(-14%, -10%) rotate(-10deg) scale(0.94);
        }
      }
      .head {
        position: relative;
        display: grid;
        justify-items: inherit;
        margin: 0;
        font-size: clamp(28px, 10cqw, 64px);
        font-weight: 700;
        letter-spacing: -0.035em;
        line-height: 1.1;
      }
      .lead {
        display: block;
        text-wrap: balance;
      }
      .slot {
        display: grid;
        justify-items: inherit;
      }
      .word {
        grid-area: 1 / 1;
        padding: 0 0.05em 0.14em;
        white-space: nowrap;
        color: transparent;
        background-image: linear-gradient(
          100deg,
          var(--mid),
          var(--hi) 30%,
          var(--lo) 66%,
          var(--mid)
        );
        background-size: 200% 100%;
        -webkit-background-clip: text;
        background-clip: text;
        opacity: 0;
        transform: translateY(0.42em);
        filter: blur(10px);
        transition:
          opacity 0.5s var(--g-out),
          transform 0.8s var(--g-spring),
          filter 0.6s var(--g-out);
        animation: flow 7s linear infinite;
        animation-play-state: paused;
      }
      .word.in {
        opacity: 1;
        transform: translateY(0);
        filter: blur(0);
      }
      .word.out {
        transform: translateY(-0.42em);
        transition:
          opacity 0.3s linear,
          transform 0.45s ease-in,
          filter 0.35s linear;
      }
      .nd-wait .word.in {
        opacity: 0;
        transform: translateY(0.42em);
        filter: blur(10px);
      }
      .nd-rise .word.in {
        transition-delay: 0.18s;
      }
      @keyframes flow {
        to {
          background-position: -200% 0;
        }
      }
      .root.on .word,
      .root.on .glow {
        animation-play-state: running;
      }
      .text {
        position: relative;
        max-width: 34em;
        margin: 0;
        font-size: 16px;
        color: var(--g-ink2);
        text-wrap: pretty;
      }
      .actions {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
        margin-top: 6px;
      }
      .root.a-start .actions {
        justify-content: flex-start;
      }
      @container (min-width: 620px) {
        .root {
          gap: 22px;
        }
        .text {
          font-size: 20px;
        }
      }
      @container (max-width: 380px) {
        .actions {
          display: grid;
          width: 100%;
        }
      }
      @media (forced-colors: active) {
        .word {
          color: CanvasText;
          background-image: none;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { locale } = useLocale(context);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const visible = useVisible(root);
    const [turn, setTurn] = useState(FIRST_TURN);
    const [hover, setHover] = useState(false);
    const [focus, setFocus] = useState(false);

    const words = cleanWords(props.words, []);
    const count = words.length;
    const moving = visible && !hover && !focus && count > 1;

    useEffect(() => {
      if (!moving) return;
      const timer = setInterval(() => {
        setTurn((now) => nextTurn(now, count));
      }, props.interval);
      return () => {
        clearInterval(timer);
      };
    }, [moving, count, props.interval]);

    const lead = givenText(props.lead) ?? "";
    const text = givenText(props.text);
    const labels = {
      primary: givenText(props.primary),
      secondary: givenText(props.secondary),
    };
    const links = { primary: props.primaryLink, secondary: props.secondaryLink };
    const button = (which: (typeof BUTTONS)[number]) => {
      const label = labels[which];
      if (label === undefined) return null;
      const main = which === "primary";
      return (
        <nd-button
          exportparts={EXPORT_PARTS["nd-button"]}
          part={part(which)}
          label={label}
          link={links[which]}
          variant={main ? "solid" : "outline"}
          icon={main ? "arrow-right" : "none"}
          locale={locale}
          {...on("nd-button:press", () => {
            emit("press", { button: which });
          })}
        >
          {label}
        </nd-button>
      );
    };
    const actions = [button("primary"), button("secondary")];

    return (
      <div
        class={rootClass(
          props.theme,
          seen,
          "root",
          props.align === "start" && "a-start",
          visible && "on",
        )}
        ref={root}
        onPointerEnter={() => {
          setHover(true);
        }}
        onPointerLeave={() => {
          setHover(false);
        }}
        onFocusIn={() => {
          setFocus(true);
        }}
        onFocusOut={() => {
          setFocus(false);
        }}
      >
        <span class="sky" aria-hidden="true">
          <span class="glow g1" />
          <span class="glow g2" />
          <span class="glow g3" />
          <span class="glow g4" />
        </span>
        <Heading level={props.level} class="head nd-rise" part={part("headline")}>
          <span class="nd-sr">{sentence(lead, words)}</span>
          <span class="lead" aria-hidden="true">
            {lead}
          </span>
          <span class="slot" part={part("word")} aria-hidden="true">
            {words.map((word, at) => (
              <span
                class={cx("word", wordClass(wordState(at, turn, count)))}
                key={`${String(at)}-${word}`}
              >
                {word}
              </span>
            ))}
          </span>
        </Heading>
        {text === undefined ? null : (
          <p class="text nd-rise" part={part("text")} style={{ "--nd-i": "2" }}>
            {text}
          </p>
        )}
        {actions.every((action) => action === null) ? null : (
          <div class="actions nd-rise" style={{ "--nd-i": "4" }}>
            {actions}
          </div>
        )}
      </div>
    );
  },
});
