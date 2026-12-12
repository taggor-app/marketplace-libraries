/**
 * Star rating (`nd-star-rating`): five stars that store one score in the site's `ratings`
 * collection. Hovering or arrowing fills the stars one after the other with a spring pop and
 * changes the caption; choosing bursts a few sparks from the chosen star (they stay inside the
 * component's box) and, once Taggor accepted the score, a short thanks takes the caption's place.
 *
 * - `useTaggorData` with a declared collection and no personal data: a rating is the subject id
 *   the page gave and a score from 1 to 5, with no visitor identifier;
 * - a real `role="radiogroup"`: arrows, Home and End move the choice, Enter or Space confirms
 *   it, and the caption is a polite live region;
 */
import { defineTaggorComponent, prop, useTaggorData, useTrack } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { focusNth } from "../../../shared/keys";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { captionOf, sparks, STARS, stepScore, THANKS_AFTER_MS } from "./stars";
import type { Phase } from "./stars";

/** The landing points of the burst, the same for every rating. */
const BURST = sparks(8);

export default defineTaggorComponent({
  name: "nd-star-rating",
  tag: "nd-star-rating",
  title: "Star rating",
  description:
    "Five stars that fill in sequence with a spring pop; choosing bursts a few sparks, changes the caption and stores the score.",
  props: {
    subject: prop.string({
      minLength: 1,
      maxLength: 40,
      default: "experience",
      description: "What is being rated: tells this rating's rows apart from others of the site.",
    }),
    question: prop.string({ maxLength: 120, description: "The question." }),
    captions: prop.array({
      description: "The caption of each score: exactly five, from one star to five.",
      items: { type: "string", minLength: 1, maxLength: 40 },
      minItems: 5,
      maxItems: 5,
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    submit: {
      description: "The rating was accepted by Taggor.",
      detail: {
        type: "object",
        fields: { score: { type: "number", integer: true, min: 1, max: 5 } },
        required: ["score"],
      },
    },
  },
  data: {
    collections: {
      ratings: {
        description: "One row per rating.",
        fields: {
          subject: { type: "string", minLength: 1, maxLength: 40 },
          score: { type: "number", integer: true, min: 1, max: 5 },
        },
        required: ["subject", "score"],
      },
    },
    track: { rate: { props: { score: { type: "number", integer: true, min: 1, max: 5 } } } },
  },
  parts: {
    star: { description: "Each star." },
    caption: { description: "The line under the stars." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      /* The padding is the room the sparks fly in; the clip guarantees none of them leaves the box. */
      .root {
        --nd-rise: 12px;
        --x: 0px;
        --y: 0px;
        display: grid;
        justify-items: center;
        gap: 12px;
        width: 100%;
        max-width: 380px;
        margin-inline: auto;
        padding: 20px 16px;
        overflow: clip;
        text-align: center;
        container-type: inline-size;
      }
      .q {
        font-size: 20px;
        letter-spacing: -0.02em;
        text-wrap: balance;
      }
      .stars {
        display: flex;
        justify-content: center;
        gap: 2px;
      }
      .star {
        position: relative;
        display: grid;
        place-items: center;
        width: 52px;
        height: 52px;
        padding: 0;
        color: var(--g-ink3);
        background-color: transparent;
        border: 0;
        border-radius: 50%;
        cursor: pointer;
      }
      .star svg {
        width: 40px;
        height: 40px;
        fill: transparent;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linejoin: round;
        transform: scale(0.84);
        transition:
          transform 0.5s var(--g-spring),
          fill 0.2s linear,
          color 0.2s linear,
          filter 0.3s linear;
      }
      .star.on {
        color: var(--g-a);
      }
      .star.on svg {
        fill: var(--g-a);
        transform: scale(1);
        filter: drop-shadow(0 4px 7px var(--g-a-glow));
        transition-delay: calc(var(--nd-i, 0) * 40ms);
      }
      .stars.live .star:hover svg {
        transform: scale(1.16);
      }
      .stars.live .star:active svg {
        transform: scale(0.92);
        transition-duration: 0.12s;
      }
      .stars.shut .star {
        cursor: default;
      }
      .star.hit svg {
        animation: pop 0.7s var(--g-spring);
      }
      .sparks {
        position: absolute;
        inset: 50% auto auto 50%;
        pointer-events: none;
      }
      .sparks i {
        position: absolute;
        width: 6px;
        height: 6px;
        margin: -3px;
        border-radius: 50%;
        background-color: var(--g-a);
        opacity: 0;
        animation: fly 0.75s var(--g-out);
      }
      .sparks i:nth-child(even) {
        width: 4px;
        height: 4px;
        margin: -2px;
        background-color: var(--g-a-text);
      }
      .cap {
        position: relative;
        display: grid;
        justify-items: center;
        min-height: 22px;
        margin: 0;
        font-size: 15px;
        font-weight: 600;
        color: var(--g-ink2);
      }
      .cap span {
        animation: in 0.45s var(--g-out);
      }
      .cap.set {
        color: var(--g-ink);
      }
      .cap.done span {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        color: var(--g-a-text);
      }
      .cap svg {
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .cap path {
        stroke-dasharray: 12;
        animation: draw 0.5s 0.15s var(--g-out) backwards;
      }
      .stars {
        --nd-delay: 0.08s;
      }
      .cap {
        --nd-delay: 0.16s;
      }
      @keyframes pop {
        0% {
          transform: scale(1);
        }
        35% {
          transform: scale(1.38) rotate(-8deg);
        }
        100% {
          transform: scale(1);
        }
      }
      @keyframes fly {
        0% {
          opacity: 1;
          transform: translate(0, 0) scale(1);
        }
        70% {
          opacity: 1;
        }
        100% {
          opacity: 0;
          transform: translate(var(--x), var(--y)) scale(0.2);
        }
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(7px);
        }
      }
      @keyframes draw {
        from {
          stroke-dashoffset: 12;
        }
      }
      @container (max-width: 300px) {
        .star {
          width: 42px;
          height: 42px;
        }
        .star svg {
          width: 32px;
          height: 32px;
        }
        .q {
          font-size: 16px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const ratings = useTaggorData(context, "ratings");
    const track = useTrack(context);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const [score, setScore] = useState(0);
    const [hover, setHover] = useState(0);
    const [phase, setPhase] = useState<Phase>("idle");
    // A double click gets the same promise back from submit: handle its outcome only once.
    const pending = useRef<Promise<unknown> | undefined>(undefined);

    const accepted = ratings.status === "success";
    useEffect(() => {
      if (phase !== "rated" || !accepted) return;
      const timer = setTimeout(() => {
        setPhase("thanked");
      }, THANKS_AFTER_MS);
      return () => {
        clearTimeout(timer);
      };
    }, [phase, accepted]);

    const captions = props.captions ?? [];
    const live = phase === "idle";
    const shown = live && hover > 0 ? hover : score;

    const confirm = (value: number) => {
      if (!live) return;
      setScore(value);
      setHover(0);
      setPhase("rated");
      const submission = ratings.submit({ subject: props.subject, score: value });
      if (submission === pending.current) return;
      pending.current = submission;
      void submission.then((outcome) => {
        if (!outcome.ok) {
          setPhase("idle");
          return;
        }
        emit("submit", { score: value });
        track("rate", { score: value });
      });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const next = live ? stepScore(score, event.key) : undefined;
      if (next === undefined) return;
      event.preventDefault();
      setScore(next);
      focusNth(event.currentTarget as HTMLElement, "[role=radio]", next - 1);
    };

    const caption =
      phase === "thanked" ? t("thanks") : shown > 0 ? captionOf(captions, shown) : t("prompt");

    return (
      <div class={rootClass(props.theme, seen, "root")} ref={root}>
        <p class="nd-title q nd-rise" id="q">
          {givenText(props.question)}
        </p>
        <div
          class={cx("stars", "nd-rise", live ? "live" : "shut")}
          role="radiogroup"
          aria-labelledby="q"
          aria-describedby="keys"
          onKeyDown={onKeyDown}
          onPointerLeave={() => {
            setHover(0);
          }}
        >
          {Array.from({ length: STARS }, (_, at) => {
            const value = at + 1;
            const hit = !live && value === score;
            return (
              <button
                type="button"
                key={value}
                class={cx("star", value <= shown && "on", hit && "hit")}
                part={part("star")}
                style={{ "--nd-i": String(at) }}
                role="radio"
                aria-checked={value === score ? "true" : "false"}
                aria-disabled={live ? undefined : "true"}
                aria-label={t("stars", { n: value })}
                tabIndex={value === Math.max(1, score) ? 0 : -1}
                onPointerEnter={() => {
                  if (live) setHover(value);
                }}
                onClick={() => {
                  confirm(value);
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.8l2.85 5.78 6.38.93-4.62 4.5 1.09 6.35L12 17.36l-5.7 3 1.09-6.35-4.62-4.5 6.38-.93z" />
                </svg>
                {hit ? (
                  <span class="sparks" aria-hidden="true">
                    {BURST.map((spark, index) => (
                      <i
                        key={index}
                        style={{
                          "--x": `${String(spark.x)}px`,
                          "--y": `${String(spark.y)}px`,
                        }}
                      />
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <span class="nd-sr" id="keys">
          {t("keys")}
        </span>
        <p
          class={cx("cap", "nd-rise", phase === "thanked" ? "done" : shown > 0 && "set")}
          part={part("caption")}
          role="status"
        >
          <span key={caption}>
            {phase === "thanked" ? (
              <svg viewBox="0 0 18 18" aria-hidden="true">
                <path d="M4 9.4l3.2 3.2L14 5.6" pathLength={12} />
              </svg>
            ) : null}
            {caption}
          </span>
        </p>
        {ratings.status === "error" ? (
          <p class="nd-error" role="alert">
            {ratings.error?.message}
          </p>
        ) : null}
      </div>
    );
  },
});
