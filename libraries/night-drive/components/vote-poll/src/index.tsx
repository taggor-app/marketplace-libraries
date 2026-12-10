/**
 * Vote poll (`nd-vote-poll`): one question, a few options, one vote stored in the site's `votes`
 * collection. Choosing an option turns the list into the result: each option becomes a bar that
 * fills to its share with a spring while its percentage counts up, and the visitor's choice is
 * marked with a drawn check.
 *
 * - a declared public collection and no personal data: a vote is the poll id and the option id,
 *   and no visitor identifier exists;
 * - the results are the site's real votes: Taggor counts them per option once the poll is seen,
 *   and the visitor's own vote is added at once (taken back if Taggor refuses it);
 * - real buttons in a list, the result announced once in a polite live region.
 *
 * One component on purpose: an option is a button that turns into its own result bar.
 */
import {
  defineTaggorComponent,
  formatNumber,
  prop,
  useTaggorData,
  useTrack,
} from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen, useTween } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { inOrder, leader, shares, withVote } from "./tally";

/** The site's votes per option, and whether the visitor's own vote is among them. */
interface Tally {
  readonly counts: readonly number[];
  readonly withMine: boolean;
}

/** A number that counts up to `value` (whole), as text. */
const Count = ({
  value,
  ms,
  format,
}: {
  value: number;
  ms: number;
  format: (n: number) => string;
}) => <>{format(Math.round(useTween(value, ms)))}</>;

export default defineTaggorComponent({
  name: "nd-vote-poll",
  tag: "nd-vote-poll",
  title: "Vote poll",
  description:
    "A one-question poll: choosing an option turns the list into bars that fill to their share while the percentages count up.",
  props: {
    pollId: prop.string({
      minLength: 1,
      maxLength: 40,
      default: "poll",
      description: "Tells this poll's votes apart from other polls of the site.",
    }),
    question: prop.string({ maxLength: 160, description: "The question." }),
    options: prop.array({
      description: "The answers: an id (what is stored) and the text shown.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 80 },
        },
        required: ["id", "label"],
      },
      minItems: 2,
      maxItems: 6,
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    submit: {
      description: "The vote was accepted by Taggor.",
      detail: {
        type: "object",
        fields: {
          option: { type: "string", maxLength: 40 },
          index: { type: "number", integer: true, min: 0, max: 5 },
        },
        required: ["option", "index"],
      },
    },
  },
  data: {
    collections: {
      votes: {
        description:
          "One row per vote. Public, so the poll can count the votes; a vote holds no personal data.",
        visibility: "public",
        fields: {
          poll_id: { type: "string", minLength: 1, maxLength: 40 },
          option: { type: "string", minLength: 1, maxLength: 40 },
        },
        required: ["poll_id", "option"],
      },
    },
    track: { vote: { props: { index: { type: "number", integer: true, min: 0, max: 5 } } } },
  },
  parts: {
    option: { description: "Each option, a button before the vote and a result bar after." },
    bar: { description: "The fill of a result bar." },
    total: { description: "The line under the options." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      .root {
        --share: 0;
        display: grid;
        gap: 16px;
        width: 100%;
        max-width: 440px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .q {
        font-size: 20px;
        line-height: 1.25;
        letter-spacing: -0.02em;
        text-wrap: balance;
      }
      .list {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .opt {
        position: relative;
        display: grid;
        grid-template-columns: 20px 1fr auto;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 48px;
        padding: 8px 14px;
        overflow: hidden;
        font: inherit;
        font-size: 15px;
        font-weight: 550;
        text-align: start;
        color: var(--g-ink);
        background-color: var(--g-fill);
        border: 0;
        border-radius: var(--g-r2);
        box-shadow: inset 0 0 0 1px var(--g-line);
        cursor: pointer;
        transition:
          transform 0.4s var(--g-spring),
          box-shadow 0.25s linear,
          background-color 0.25s linear;
      }
      .opt.open:hover {
        background-color: var(--g-fill2);
        box-shadow: inset 0 0 0 1px var(--g-ink3);
      }
      .opt.open:active {
        transform: scale(0.985);
        transition-duration: 0.12s;
      }
      .opt.shut {
        cursor: default;
        background-color: transparent;
      }
      .opt.mine {
        font-weight: 650;
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--g-a) 55%, transparent);
      }
      .bar {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        width: calc(var(--share) * 1%);
        border-radius: inherit;
        background-color: var(--g-fill2);
        transition:
          width 1.1s var(--g-spring),
          background-color 0.3s linear;
        transition-delay: calc(var(--nd-i, 0) * 70ms), 0s;
        pointer-events: none;
      }
      .opt.mine .bar {
        background-color: color-mix(in oklab, var(--g-a) 26%, transparent);
      }
      .dot {
        position: relative;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        box-shadow: inset 0 0 0 1.5px var(--g-ink3);
        transition:
          box-shadow 0.25s linear,
          background-color 0.25s linear,
          opacity 0.25s linear,
          transform 0.5s var(--g-spring);
      }
      .opt.open:hover .dot {
        box-shadow:
          inset 0 0 0 1.5px var(--g-a-text),
          inset 0 0 0 5px var(--g-a-soft);
      }
      .opt.shut .dot {
        opacity: 0;
        transform: scale(0.5);
      }
      .opt.mine .dot {
        opacity: 1;
        transform: scale(1);
        background-color: var(--g-a);
        box-shadow: none;
      }
      .dot svg {
        position: absolute;
        inset: 0;
        width: 20px;
        height: 20px;
        fill: none;
        stroke: var(--g-on-a);
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .dot path {
        stroke-dasharray: 12;
        stroke-dashoffset: 12;
        transition: stroke-dashoffset 0.45s 0.2s var(--g-out);
      }
      .opt.mine .dot path {
        stroke-dashoffset: 0;
      }
      .label {
        position: relative;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .pct {
        position: relative;
        font-size: 15px;
        opacity: 0;
        transform: translateX(8px);
        transition:
          opacity 0.3s linear,
          transform 0.6s var(--g-spring);
        transition-delay: calc(var(--nd-i, 0) * 70ms);
      }
      .counted .opt.shut .pct {
        opacity: 1;
        transform: translateX(0);
      }
      .opt.lead .pct {
        color: var(--g-a-text);
      }
      .foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 20px;
        margin: 0;
        font-size: 13px;
        font-weight: 550;
        color: var(--g-ink2);
      }
      @container (max-width: 300px) {
        .q {
          font-size: 16px;
        }
        .opt {
          padding: 8px 12px;
          font-size: 14px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const votes = useTaggorData(context, "votes");
    const track = useTrack(context);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const [picked, setPicked] = useState<number | undefined>(undefined);
    const [tally, setTally] = useState<Tally | undefined>(undefined);
    const [lost, setLost] = useState(false);
    // A double click gets the same promise back from submit: handle its outcome only once.
    const pending = useRef<Promise<unknown> | undefined>(undefined);
    // While a vote is out, a count may or may not hold it: only the count after it is trusted.
    const sent = useRef(false);

    const options = props.options ?? [];
    const ids = options.map((option) => option.id).join("\n");

    /** Asks Taggor for the votes of this poll per option. */
    const count = (withMine: boolean) => {
      void votes.count({ by: "option", where: { poll_id: props.pollId } }).then((outcome) => {
        if (!outcome.ok) {
          if (withMine) setLost(true);
          return;
        }
        if (!withMine && sent.current) return;
        setTally({ counts: inOrder(ids.split("\n"), outcome.counts), withMine });
      });
    };

    // The votes are counted once the poll comes into view, before anyone needs them.
    useEffect(() => {
      if (!seen || ids === "") return;
      setTally(undefined);
      count(false);
    }, [seen, props.pollId, ids]);

    const counts =
      tally === undefined
        ? undefined
        : withVote(tally.counts, options.length, tally.withMine ? undefined : picked);
    const percents = counts === undefined ? [] : shares(counts);
    const total = counts === undefined ? 0 : counts.reduce((sum, value) => sum + value, 0);
    const ahead = counts === undefined ? -1 : leader(counts);
    const voted = picked !== undefined;
    const counted = voted && counts !== undefined;
    const number = (value: number) => formatNumber(locale, value);
    const mine = picked === undefined ? undefined : options[picked];

    const choose = (at: number) => {
      const option = options[at];
      if (voted || option === undefined) return;
      // The result shows at once; a vote Taggor refuses is taken back below.
      setPicked(at);
      sent.current = true;
      const submission = votes.submit({ poll_id: props.pollId, option: option.id });
      if (submission === pending.current) return;
      pending.current = submission;
      const known = tally !== undefined;
      void submission.then((outcome) => {
        if (!outcome.ok) {
          sent.current = false;
          setPicked(undefined);
          return;
        }
        // Without a count from before the vote, the one after it already holds the vote.
        if (!known) count(true);
        emit("submit", { option: option.id, index: at });
        track("vote", { index: at });
      });
    };

    const foot = !voted
      ? t("hint")
      : counts !== undefined
        ? t("votes", { n: number(total), count: total })
        : lost
          ? t("uncounted")
          : t("counting");

    // Nothing to show until the page gives its content.
    if (options.length === 0)
      return <section class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <section
        class={rootClass(props.theme, seen, "root", "nd-tile", counted && "counted")}
        ref={root}
        aria-labelledby="q"
      >
        <Heading level={props.level} class="nd-title q" id="q">
          {givenText(props.question)}
        </Heading>
        <ul class="list">
          {options.map((option, at) => {
            const own = at === picked;
            return (
              <li class="nd-rise" key={option.id} style={{ "--nd-i": String(at) }}>
                <button
                  type="button"
                  class={cx(
                    "opt",
                    voted ? "shut" : "open",
                    own && "mine",
                    counted && at === ahead && "lead",
                  )}
                  part={part("option")}
                  style={{ "--share": String(counted ? (percents[at] ?? 0) : 0) }}
                  aria-disabled={voted ? "true" : undefined}
                  aria-pressed={voted ? (own ? "true" : "false") : undefined}
                  onClick={() => {
                    choose(at);
                  }}
                >
                  <span class="bar" part={part("bar")} aria-hidden="true" />
                  <span class="dot" aria-hidden="true">
                    <svg viewBox="0 0 20 20">
                      <path d="M6 10.4l2.7 2.7 5.4-5.9" pathLength={12} />
                    </svg>
                  </span>
                  <span class="label">
                    {option.label}
                    {own ? <span class="nd-sr"> ({t("yours")})</span> : null}
                  </span>
                  <span class="pct nd-num" aria-hidden={counted ? undefined : "true"}>
                    <Count value={counted ? (percents[at] ?? 0) : 0} ms={900} format={number} />%
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p class="foot" part={part("total")}>
          <span>{foot}</span>
        </p>
        {votes.status === "error" ? (
          <p class="nd-error" role="alert">
            {votes.error?.message}
          </p>
        ) : null}
        <span class="nd-sr" role="status">
          {mine === undefined || (!counted && !lost)
            ? ""
            : !counted
              ? t("uncounted")
              : t("thanks", {
                  option: mine.label,
                  percent: String(percents[picked ?? 0] ?? 0),
                  n: number(total),
                  count: total,
                })}
        </span>
      </section>
    );
  },
});
