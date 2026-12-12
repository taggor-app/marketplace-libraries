/**
 * Step timeline (`nd-step-timeline`): the steps of a process and how far it went.
 *
 * - a connecting line that draws itself, segment after segment, up to the current step; each done
 *   step gets a check that strokes in as the line passes and the current one a ring that breathes
 *   three times;
 * - a press or an arrow key on a step makes it the current one: the line goes on from where it
 *   was to the new step, or draws back to it;
 * - a vertical list on a narrow container and a horizontal one on a wide one (`@container`);
 * - an ordered list of real buttons, the current one marked with `aria-current="step"` and each
 *   one read as "Step 2 of 4, completed";
 * - under `prefers-reduced-motion` the timeline is simply at its step.
 *
 * One component on purpose: the steps are the items of one ordered list, joined by one line that
 * draws across them, so a step means nothing outside its timeline.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { clampCurrent, keyTarget, stateOf } from "./steps";

export default defineTaggorComponent({
  name: "nd-step-timeline",
  tag: "nd-step-timeline",
  title: "Step timeline",
  description:
    "The steps of a process: the line draws itself up to the current step, done steps get a check that strokes in and the current one a ring that breathes.",
  props: {
    steps: prop.array({
      description: "The steps, in order and in the site's language.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          heading: { type: "string", minLength: 1, maxLength: 40 },
          text: { type: "string", maxLength: 120 },
        },
        required: ["id", "heading"],
      },
      minItems: 2,
      maxItems: 6,
    }),
    current: prop.number({
      min: 1,
      max: 7,
      integer: true,
      default: 1,
      description:
        "The step in progress, from 1; one more than the number of steps marks them all done.",
    }),
    interactive: prop.boolean({
      description:
        "Lets the visitor choose a step (each becomes a button, and change is emitted). Off, the timeline only shows where things are.",
    }),
    label: prop.string({
      maxLength: 80,
      description: "What the steps are about, read by screen readers only (it shows nowhere).",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor made another step the current one.",
      detail: {
        type: "object",
        fields: {
          selected: { type: "string", maxLength: 40 },
          step: { type: "number", integer: true, min: 1, max: 6 },
        },
        required: ["selected", "step"],
      },
    },
  },
  parts: {
    step: { description: "Each step (a button when interactive)." },
    marker: { description: "The round marker of a step." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        --m: 36px;
        --step: 230ms;
        width: 100%;
        max-width: 760px;
        margin-inline: auto;
        padding: 6px;
        container-type: inline-size;
      }
      .list {
        display: grid;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .item {
        position: relative;
        transition:
          opacity 0.5s var(--g-out),
          transform 0.7s var(--g-spring);
        transition-delay: calc(var(--nd-i, 0) * 80ms);
      }
      .nd-wait .item {
        opacity: 0;
        transform: translateY(14px);
      }
      /* The line between a marker and the next one: a track and a fill that grows along it. */
      .seg {
        position: absolute;
        inset: calc(var(--m) + 6px) auto 6px calc(var(--m) / 2 - 1px);
        width: 2px;
        border-radius: 2px;
        background-color: var(--g-fill2);
        overflow: hidden;
      }
      .seg::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: 2px;
        background-color: var(--g-a);
        transform: scale(0);
        transform-origin: 0 0;
        transition: transform 0.25s var(--g-out);
      }
      .item.done .seg::after {
        transform: scale(1);
        transition: transform var(--step) linear;
        transition-delay: calc(max(0, var(--nd-i, 0) - var(--from, 0)) * var(--step) + 120ms);
      }
      .step {
        position: relative;
        display: grid;
        grid-template-columns: var(--m) 1fr;
        gap: 14px;
        width: 100%;
        min-height: 76px;
        padding: 0 0 22px;
        font: inherit;
        text-align: start;
        color: var(--g-ink);
        background-color: transparent;
        border: 0;
        border-radius: var(--g-r3);
        cursor: pointer;
      }
      .step.fixed {
        cursor: default;
      }
      .step:focus-visible {
        outline-offset: 4px;
      }
      .item:last-child .step {
        min-height: 0;
        padding-bottom: 0;
      }
      .mark {
        position: relative;
        display: grid;
        place-items: center;
        width: var(--m);
        height: var(--m);
        font-size: 14px;
        border-radius: 50%;
        color: var(--g-ink2);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1.5px var(--g-line);
        transition:
          background-color 0.3s linear,
          color 0.3s linear,
          box-shadow 0.3s linear,
          transform 0.6s var(--g-spring);
        transition-delay: 0s;
      }
      button.step:hover .mark {
        transform: scale(1.1);
      }
      button.step:active .mark {
        transform: scale(0.94);
        transition-duration: 0.12s;
      }
      .item.done .mark {
        color: var(--g-on-a);
        background-color: var(--g-a);
        box-shadow:
          var(--g-glare),
          0 8px 16px -10px var(--g-a-glow);
        transition-delay: calc(max(0, var(--nd-i, 0) - var(--from, 0)) * var(--step));
      }
      .item.current .mark {
        color: var(--g-a-text);
        background-color: var(--g-a-soft);
        box-shadow: inset 0 0 0 2px var(--g-a);
        transition-delay: calc(max(0, var(--nd-i, 0) - var(--from, 0)) * var(--step));
      }
      .num,
      .mark svg {
        grid-area: 1 / 1;
        transition:
          opacity 0.2s linear,
          transform 0.5s var(--g-spring);
        transition-delay: inherit;
      }
      .mark svg {
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
        opacity: 0;
      }
      .mark path {
        stroke-dasharray: 20;
        stroke-dashoffset: 20;
        transition: stroke-dashoffset 0.2s linear;
      }
      .item.done .num {
        opacity: 0;
        transform: scale(0.4);
      }
      .item.done .mark svg {
        opacity: 1;
      }
      .item.done .mark path {
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.45s var(--g-out);
        transition-delay: calc(max(0, var(--nd-i, 0) - var(--from, 0)) * var(--step) + 60ms);
      }
      .halo {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        box-shadow: 0 0 0 2px var(--g-a);
        opacity: 0;
        pointer-events: none;
      }
      .item.current .halo {
        animation: breathe 1.7s var(--g-out) 3 both;
        animation-delay: calc(max(0, var(--nd-i, 0) - var(--from, 0)) * var(--step) + 150ms);
      }
      @keyframes breathe {
        0% {
          opacity: 0.7;
          transform: scale(1);
        }
        100% {
          opacity: 0;
          transform: scale(1.9);
        }
      }
      .copy {
        display: grid;
        align-content: start;
        gap: 2px;
        min-width: 0;
        padding-top: 7px;
      }
      .title {
        font-size: 15px;
        font-weight: 650;
        letter-spacing: -0.01em;
        line-height: 1.3;
        transition: color 0.3s linear;
      }
      .text {
        font-size: 13.5px;
        line-height: 1.4;
        color: var(--g-ink2);
        transition: color 0.3s linear;
      }
      .item.upcoming .title {
        color: var(--g-ink2);
      }
      .item.upcoming .text {
        color: var(--g-ink3);
      }
      .item.current .title {
        color: var(--g-a-text);
      }
      /* Before first sight: nothing drawn. */
      .root.zero .seg::after {
        transform: scale(0);
      }
      .root.zero .mark {
        color: var(--g-ink2);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1.5px var(--g-line);
      }
      .root.zero .num {
        opacity: 1;
        transform: none;
      }
      .root.zero .mark svg {
        opacity: 0;
      }
      .root.zero .mark path {
        stroke-dashoffset: 20;
      }
      .root.zero .halo {
        animation: none;
      }
      @container (min-width: 560px) {
        .list {
          grid-auto-flow: column;
          grid-auto-columns: 1fr;
        }
        .seg {
          inset: calc(var(--m) / 2 - 1px) 6px auto calc(var(--m) + 6px);
          width: auto;
          height: 2px;
        }
        .step {
          grid-template-columns: 1fr;
          gap: 12px;
          min-height: 0;
          padding: 0 16px 0 0;
        }
        .item:last-child .seg {
          display: none;
        }
        .copy {
          padding-top: 0;
        }
      }
      @container (max-width: 559.9px) {
        .item:last-child .seg {
          display: none;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    // The step the line starts from: 0 on first sight, then the step that was current before, so a
    // change only draws the segments between the two.
    const [from, setFrom] = useState(0);

    const steps = props.steps ?? [];
    const count = steps.length;
    const [current, setCurrent] = useState(() => clampCurrent(props.current, count));

    /** Makes a step the current one; the line moves from the step that was current. */
    const show = (next: number) => {
      setFrom(Math.max(0, current - 1));
      setCurrent(next);
    };

    const fromPage = useRef(props.current);
    useEffect(() => {
      if (fromPage.current === props.current) return;
      fromPage.current = props.current;
      show(clampCurrent(props.current, count));
      // Only a change of the prop moves the step; `show` is new on every render.
    }, [props.current, count]);

    const choose = (position: number) => {
      const step = steps[position - 1];
      if (step === undefined || position === current) return;
      show(position);
      emit("change", { selected: step.id, step: position });
    };

    // The step the Tab key lands on: the current one, or the last when all are done.
    const stop = Math.min(current, count);

    return (
      <div
        class={rootClass(props.theme, seen, "root", !seen && "zero")}
        ref={root}
        style={{ "--from": String(from) }}
      >
        <ol class="list" aria-label={givenText(props.label)}>
          {steps.map((step, at) => {
            const position = at + 1;
            const state = stateOf(position, current);
            const inside = (
              <>
                <span class="mark nd-num" part={part("marker")} aria-hidden="true">
                  <span class="halo" />
                  <span class="num">{position}</span>
                  <svg viewBox="0 0 18 18">
                    <path d="M4.4 9.4l3 3 6.2-6.8" pathLength={20} />
                  </svg>
                </span>
                <span class="copy">
                  <span class="nd-sr">
                    {t("position", { n: position, total: count })}, {t(state)}:
                  </span>
                  <span class="title">{step.heading}</span>
                  {step.text === undefined ? null : <span class="text">{step.text}</span>}
                </span>
              </>
            );
            return (
              <li class={cx("item", state)} key={step.id} style={{ "--nd-i": String(at) }}>
                <span class="seg" aria-hidden="true" />
                {props.interactive ? (
                  <button
                    type="button"
                    class="step"
                    part={part("step")}
                    id={`s-${String(position)}`}
                    aria-current={state === "current" ? "step" : undefined}
                    // One tab stop for the group: the arrows move between the steps.
                    tabIndex={position === stop ? 0 : -1}
                    onClick={() => {
                      choose(position);
                    }}
                    onKeyDown={(event) => {
                      const target = keyTarget(position, event.key, count);
                      if (target === undefined) return;
                      event.preventDefault();
                      choose(target);
                      root.current?.querySelector<HTMLElement>(`#s-${String(target)}`)?.focus();
                    }}
                  >
                    {inside}
                  </button>
                ) : (
                  <div
                    class="step fixed"
                    part={part("step")}
                    aria-current={state === "current" ? "step" : undefined}
                  >
                    {inside}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  },
});
