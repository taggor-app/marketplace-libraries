/**
 * Score survey (`nd-score-survey`): the "how likely are you to recommend" question on a scale from
 * 0 to 10, stored in the site's `responses` collection. The scale is a row of pills with a
 * selection that glides to the chosen score; after a choice a follow-up question slides open with
 * the send button, and sending folds the form into a thanks with a check that draws itself.
 *
 * - a declared collection and no personal data asked for: a response is the survey id, the score
 *   and an optional comment, with no visitor identifier; the comment is free text, so the field
 *   asks the visitor to leave personal details out;
 * - one accent only: the trail behind the selection grows stronger toward the chosen score
 *   instead of going from red to green;
 * - a real `role="radiogroup"` (arrows, Home and End), the thanks announced and focused;
 * - built from other Night Drive components: `nd-text-field` (the comment), `nd-button` (send)
 *   and `nd-success-panel` (the thanks).
 */
import { defineTaggorComponent, prop, useTaggorData, useTrack } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { fieldValue } from "../../../shared/fields";
import { focusNth } from "../../../shared/keys";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { foldStyles, surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { bandOf, COLUMNS, SCORES, spot, stepScore } from "./score";

/** The follow-up question of each band. */
const WHY = { low: "whyLow", mid: "whyMid", high: "whyHigh" } as const;

export default defineTaggorComponent({
  name: "nd-score-survey",
  tag: "nd-score-survey",
  title: "Score survey",
  description:
    "A 0 to 10 recommendation scale with a gliding selection; a follow-up question slides open and sending folds into a thanks.",
  props: {
    survey: prop.string({
      minLength: 1,
      maxLength: 40,
      default: "recommend",
      description: "Tells this survey's responses apart from other surveys of the site.",
    }),
    question: prop.string({ maxLength: 160, description: "The question." }),
    lowLabel: prop.string({ maxLength: 30, description: "The text under the low end." }),
    highLabel: prop.string({ maxLength: 30, description: "The text under the high end." }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    submit: {
      description: "The response was accepted by Taggor.",
      detail: {
        type: "object",
        fields: { score: { type: "number", integer: true, min: 0, max: 10 } },
        required: ["score"],
      },
    },
  },
  data: {
    collections: {
      responses: {
        description: "One row per response.",
        fields: {
          survey: { type: "string", minLength: 1, maxLength: 40 },
          score: { type: "number", integer: true, min: 0, max: 10 },
          comment: { type: "string", maxLength: 500 },
        },
        required: ["survey", "score"],
      },
    },
    track: { submit: { props: { score: { type: "number", integer: true, min: 0, max: 10 } } } },
  },
  parts: {
    scale: { description: "The row of scores." },
    comment: { description: "The follow-up text field." },
    button: { description: "The send button." },
    thanks: { description: "The thanks shown after sending." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    foldStyles,
    css`
      .root {
        --nd-rise: 14px;
        --x: 0;
        --x6: 0;
        --y6: 0;
        width: 100%;
        max-width: 540px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .root {
        --nd-fold: 0.6s;
      }
      /* Room for the focus ring of what sits at the edge of a folding area. */
      .pad {
        display: grid;
        gap: 14px;
        padding: 4px;
        margin: -4px;
      }
      .q {
        font-size: 20px;
        line-height: 1.25;
        letter-spacing: -0.02em;
        text-wrap: balance;
      }
      .scale {
        position: relative;
        display: grid;
        grid-template-columns: repeat(6, 1fr);
        overflow: hidden;
        border-radius: var(--g-r3);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
      }
      .thumb {
        position: absolute;
        inset: 0 auto auto 0;
        width: calc(100% / 6);
        height: 44px;
        padding: 4px;
        opacity: 0;
        transform: translate(calc(var(--x6) * 100%), calc(var(--y6) * 100%));
        transition:
          transform 0.55s var(--g-spring),
          opacity 0.2s linear;
        pointer-events: none;
      }
      .thumb::before {
        content: "";
        display: block;
        height: 100%;
        border-radius: calc(var(--g-r3) - 3px);
        background-color: var(--g-a);
        box-shadow:
          var(--g-glare),
          0 3px 10px -3px var(--g-a-glow);
        transform: scale(0.5);
        transition: transform 0.5s var(--g-spring);
      }
      .scale.set .thumb {
        opacity: 1;
      }
      .scale.set .thumb::before {
        transform: scale(1);
      }
      .cell {
        position: relative;
        height: 44px;
        padding: 0;
        font: inherit;
        font-size: 15px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--g-ink2);
        background-color: transparent;
        border: 0;
        cursor: pointer;
        transition:
          color 0.2s linear,
          background-color 0.35s linear;
        transition-delay: 0s, calc(var(--nd-i, 0) * 18ms);
      }
      .cell span {
        display: block;
        transition: transform 0.4s var(--g-spring);
      }
      .cell:hover {
        color: var(--g-ink);
      }
      .cell:hover span {
        transform: scale(1.22);
      }
      .cell:active span {
        transform: scale(0.9);
      }
      .cell:focus-visible {
        outline: 2px solid var(--g-ink);
        outline-offset: -2px;
        border-radius: var(--g-r3);
      }
      /* One accent: the trail gets stronger up to the chosen score, which it runs under. */
      .cell.in {
        color: var(--g-a-text);
        background-color: color-mix(
          in oklab,
          var(--g-a) calc(5% + var(--nd-i, 0) * 2.4%),
          transparent
        );
      }
      .cell[aria-checked="true"] {
        color: var(--g-on-a);
        font-weight: 700;
      }
      /* The trail ends round under the chosen score, as the selection on top of it does. */
      .cell.in[aria-checked="true"] {
        /* Around the selection's corner (inset 4px, radius r3 - 3px), so the two curves run together. */
        border-start-end-radius: calc(var(--g-r3) + 1px);
        border-end-end-radius: calc(var(--g-r3) + 1px);
      }
      .cell[aria-checked="true"] span {
        transform: scale(1.12);
      }
      .ends {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        margin: -6px 0 0;
        font-size: 12px;
        font-weight: 550;
        color: var(--g-ink2);
      }
      .more {
        display: grid;
        gap: 8px;
        padding-top: 6px;
      }
      nd-button {
        justify-self: end;
      }
      .scale {
        --nd-delay: 0.08s;
      }
      .ends {
        --nd-delay: 0.16s;
      }
      /* One row whenever a score gets about 32px; two rows (0 to 5, 6 to 10) only below that. */
      @container (min-width: 360px) {
        .scale {
          grid-template-columns: repeat(11, 1fr);
        }
        .thumb {
          width: calc(100% / 11);
          transform: translate(calc(var(--x) * 100%), 0);
        }
      }
      @container (max-width: 300px) {
        .q {
          font-size: 16px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const responses = useTaggorData(context, "responses");
    const track = useTrack(context);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const thanks = useRef<HTMLElement>(null);
    const commentField = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const [score, setScore] = useState<number | undefined>(undefined);
    // A double click gets the same promise back from submit: handle its outcome only once.
    const pending = useRef<Promise<unknown> | undefined>(undefined);

    const done = responses.status === "success" && score !== undefined;
    const busy = responses.status === "submitting";
    useEffect(() => {
      // The send button the visitor was on is folded away: the thanks takes the focus.
      if (done) thanks.current?.focus();
    }, [done]);

    const wide = spot(score ?? 0, COLUMNS.wide);
    const narrow = spot(score ?? 0, COLUMNS.narrow);
    const band = bandOf(score ?? 0);

    const onKeyDown = (event: KeyboardEvent) => {
      const next = stepScore(score, event.key);
      if (next === undefined) return;
      event.preventDefault();
      setScore(next);
      focusNth(event.currentTarget as HTMLElement, "[role=radio]", next);
    };
    const onSubmit = (event: Event) => {
      event.preventDefault();
      if (score === undefined) return;
      const text = fieldValue(commentField.current).trim();
      const submission = responses.submit({
        survey: props.survey,
        score,
        ...(text === "" ? {} : { comment: text }),
      });
      if (submission === pending.current) return;
      pending.current = submission;
      void submission.then((outcome) => {
        if (!outcome.ok) return;
        emit("submit", { score });
        track("submit", { score });
      });
    };

    const low = givenText(props.lowLabel);
    const high = givenText(props.highLabel);
    // The two ends carry their meaning in their name; the line under the scale is for the eye.
    const endLabel = (value: number) =>
      value === SCORES[0] && low !== undefined
        ? `${value}, ${low}`
        : value === SCORES.at(-1) && high !== undefined
          ? `${value}, ${high}`
          : undefined;

    return (
      <section class={rootClass(props.theme, seen, "root", "nd-tile")} ref={root}>
        <form class={cx("nd-fold", done && "shut")} onSubmit={onSubmit}>
          <div>
            <div class="pad">
              <Heading level={props.level} class="nd-title q nd-rise" id="q">
                {givenText(props.question)}
              </Heading>
              <div
                class={cx("scale", "nd-rise", score !== undefined && "set")}
                part={part("scale")}
                role="radiogroup"
                aria-labelledby="q"
                style={{
                  "--x": String(wide.x),
                  "--x6": String(narrow.x),
                  "--y6": String(narrow.y),
                }}
                onKeyDown={onKeyDown}
              >
                <span class="thumb" aria-hidden="true" />
                {SCORES.map((value) => (
                  <button
                    type="button"
                    key={value}
                    class={cx("cell", score !== undefined && value <= score && "in")}
                    style={{ "--nd-i": String(value) }}
                    role="radio"
                    aria-label={endLabel(value)}
                    aria-checked={value === score ? "true" : "false"}
                    tabIndex={value === (score ?? 0) ? 0 : -1}
                    onClick={() => {
                      setScore(value);
                    }}
                  >
                    <span>{value}</span>
                  </button>
                ))}
              </div>
              <p class="ends nd-rise" aria-hidden="true">
                <span>{low}</span>
                <span>{high}</span>
              </p>
              <div class={cx("nd-fold", score === undefined && "shut")}>
                <div>
                  <div class="pad more">
                    <nd-text-field
                      exportparts={EXPORT_PARTS["nd-text-field"]}
                      part={part("comment")}
                      ref={commentField}
                      rows={3}
                      maxLength={500}
                      label={t(WHY[band])}
                      hint={t("hint")}
                      disabled={busy}
                      locale={locale}
                    />
                    <nd-button
                      exportparts={EXPORT_PARTS["nd-button"]}
                      part={part("button")}
                      submit
                      icon="none"
                      label={t("send")}
                      state={busy ? "busy" : "idle"}
                      locale={locale}
                    >
                      {t("send")}
                    </nd-button>
                    {responses.status === "error" ? (
                      <p class="nd-error" role="alert">
                        {responses.error?.message}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
        <div class={cx("nd-fold", !done && "shut")}>
          <div>
            <nd-success-panel
              exportparts={EXPORT_PARTS["nd-success-panel"]}
              level={props.level}
              part={part("thanks")}
              ref={thanks}
              heading={t("thanks")}
              text={t("answered", { score: score ?? 0 })}
              waiting={!done}
              locale={locale}
            >
              {t("thanks")}
            </nd-success-panel>
          </div>
        </div>
        <span class="nd-sr" role="status">
          {done ? `${t("thanks")}. ${t("answered", { score })}` : ""}
        </span>
      </section>
    );
  },
});
