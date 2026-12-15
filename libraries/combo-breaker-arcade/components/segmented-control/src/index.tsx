/**
 * Segmented control (`cb-segmented-control`): two to five options in a sunken well. The chosen one
 * is an accent key that hops to it with a spring and lands on its edge.
 *
 * - a real radio group: one tab stop, arrow keys, Home and End move the choice;
 * - an option may carry a small badge (`Save 20%`);
 * - `selected` from the page moves the key; a choice by the visitor emits `change`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { focusNth, rovingIndex } from "../../../shared/keys";
import { directedKey } from "../../../shared/direction";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { indexOfOption, MAX_OPTIONS, thumbInsets } from "./segments";
import type { Option } from "./segments";

export default defineTaggorComponent({
  name: "cb-segmented-control",
  tag: "cb-segmented-control",
  title: "Segmented control",
  description:
    "Two to five options in a sunken well: the chosen one is an accent key that hops to it with a spring and lands on its edge.",
  props: {
    options: prop.array({
      description: "The options, two to five; each has an id, a short label and an optional badge.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 24 },
          badge: { type: "string", maxLength: 16 },
        },
        required: ["id", "label"],
      },
      minItems: 2,
      maxItems: MAX_OPTIONS,
    }),
    selected: prop.string({
      maxLength: 40,
      description: "The id of the chosen option; the first when missing.",
    }),
    size: sizeProp(CONTROL_PX, "tall"),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor chose another option.",
      detail: {
        type: "object",
        fields: { selected: { type: "string", maxLength: 40 } },
        required: ["selected"],
      },
      composed: false,
    },
  },
  parts: {
    track: { description: "The track." },
    thumb: { description: "The raised thumb under the chosen option." },
    option: { description: "Each option." },
  },
  cssVars: { ...CB_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        display: grid;
        container-type: inline-size;
      }
      .track {
        --h: 46px;
        --l: 0%;
        --r: 0%;
        position: relative;
        height: var(--h);
        padding: 4px;
        border: var(--g-bw) solid var(--g-edge);
        border-radius: var(--g-r2);
        background-color: var(--g-well);
        box-shadow: inset 0 3px 0 color-mix(in oklab, var(--g-edge) 14%, transparent);
      }
      .track.xs {
        --h: 28px;
        padding: 2px;
      }
      .track.sm {
        --h: 36px;
        padding: 3px;
      }
      .track.lg {
        --h: 56px;
      }
      .track.xl {
        --h: 66px;
        padding: 5px;
      }
      .rail {
        position: relative;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        height: 100%;
      }
      .thumb {
        position: absolute;
        top: 0;
        bottom: 3px;
        inset-inline-start: var(--l);
        inset-inline-end: var(--r);
        border: var(--g-bw) solid var(--g-edge);
        border-radius: calc(var(--g-r2) * 0.7);
        background-color: var(--g-a);
        box-shadow:
          0 3px 0 var(--g-edge),
          inset 0 -3px 0 var(--g-a-edge),
          var(--g-glare);
        transition:
          inset-inline-start 0.25s var(--g-pop),
          inset-inline-end 0.25s var(--g-pop);
      }
      .track.xs .thumb {
        border-width: 2px;
        bottom: 2px;
        box-shadow: 0 2px 0 var(--g-edge);
      }
      .option {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-width: 0;
        height: 100%;
        padding: 0 12px 3px;
        font: inherit;
        font-family: var(--g-round);
        font-size: 15px;
        font-weight: 800;
        color: var(--g-ink2);
        background-color: transparent;
        border: 0;
        border-radius: calc(var(--g-r2) * 0.7);
        cursor: pointer;
        transition: color 0.2s linear;
      }
      .track.xs .option {
        font-size: 12px;
        padding-bottom: 2px;
      }
      .track.sm .option {
        font-size: 13.5px;
      }
      .track.lg .option {
        font-size: 16.5px;
      }
      .track.xl .option {
        font-size: 18px;
      }
      .text {
        display: block;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        transition: transform 0.07s ease-out;
      }
      .option:hover {
        color: var(--g-ink);
      }
      .option[aria-checked="true"] {
        color: var(--g-on-a);
      }
      .option:active .text {
        transform: translateY(2px);
      }
      .option:focus-visible {
        outline-offset: -3px;
      }
      .badge {
        flex: none;
        padding: 1px 7px;
        font-size: 11.5px;
        font-weight: 800;
        white-space: nowrap;
        border: 2px solid var(--g-edge);
        border-radius: var(--g-pill);
        color: var(--g-on-play);
        background-color: var(--g-gum);
        transition: transform 0.45s var(--g-pop);
      }
      .option[aria-checked="true"] .badge {
        transform: scale(1.1) rotate(-5deg);
      }
      @container (max-width: 340px) {
        .option {
          padding-inline: 4px;
          font-size: 13px;
        }
      }
      @media (forced-colors: active) {
        .option[aria-checked="true"] {
          color: HighlightText;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);

    const options: readonly Option[] = props.options ?? [];
    const fromProps = indexOfOption(options, props.selected);
    const [choice, setChoice] = useState({ index: fromProps, back: false });
    // The page owns the starting choice: a new `selected` (or new options) moves the thumb.
    useEffect(() => {
      setChoice((current) => ({ index: fromProps, back: fromProps < current.index }));
    }, [fromProps]);

    const index = Math.min(choice.index, options.length - 1);
    const choose = (next: number) => {
      const option = options[next];
      if (option === undefined || next === index) return;
      setChoice({ index: next, back: next < index });
      emit("change", { selected: option.id });
    };
    const insets = thumbInsets(index, options.length);

    return (
      <div class={rootClass(props.theme, "root")} ref={root}>
        <div
          class={cx("track", props.size !== "md" && props.size)}
          part={part("track")}
          role="radiogroup"
          aria-label={t("label")}
          style={{ "--l": `${String(insets.left)}%`, "--r": `${String(insets.right)}%` }}
          onKeyDown={(event) => {
            const next = rovingIndex(directedKey(event), index, options.length);
            if (next === undefined) return;
            event.preventDefault();
            choose(next);
            focusNth(event.currentTarget as HTMLElement, "[role=radio]", next);
          }}
        >
          <div class="rail">
            <span class="thumb" part={part("thumb")} aria-hidden="true" />
            {options.map((option, at) => (
              <button
                type="button"
                class="option"
                part={part("option")}
                key={option.id}
                role="radio"
                aria-checked={at === index ? "true" : "false"}
                tabIndex={at === index ? 0 : -1}
                onClick={() => {
                  choose(at);
                }}
              >
                <span class="text">{option.label}</span>
                {option.badge === undefined || option.badge === "" ? null : (
                  <span class="badge">{option.badge}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  },
});
