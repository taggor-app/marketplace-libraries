/**
 * Segmented control (`mm-segmented-control`): two to five options in a ruled box, split by
 * slashes. An inverted block of ink jumps straight to the chosen one.
 *
 * - a real radio group: one tab stop, arrow keys, Home and End move the choice;
 * - an option may carry a small badge (`Save 20%`);
 * - `selected` from the page moves the thumb; a choice by the visitor emits `change`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { focusNth, rovingIndex } from "../../../shared/keys";
import { directedKey } from "../../../shared/direction";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { indexOfOption, MAX_OPTIONS, thumbInsets } from "./segments";
import type { Option } from "./segments";

export default defineTaggorComponent({
  name: "mm-segmented-control",
  tag: "mm-segmented-control",
  title: "Segmented control",
  description:
    "Two to five options in a ruled box, split by slashes: an inverted block jumps straight to the chosen one.",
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
    thumb: { description: "The inverted block under the chosen option." },
    option: { description: "Each option." },
  },
  cssVars: { ...MM_CSS_VARS },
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
        padding: 3px;
        border: var(--g-bw) solid var(--g-ink);
        border-radius: var(--g-r);
      }
      .track.xs {
        --h: 28px;
        padding: 2px;
      }
      .track.sm {
        --h: 36px;
      }
      .track.lg {
        --h: 56px;
      }
      .track.xl {
        --h: 66px;
      }
      .rail {
        position: relative;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        height: 100%;
      }
      /* The thumb is an inverted block that jumps straight to the chosen option, with no frame in
         between, and the option's ink turns over with it. */
      .thumb {
        position: absolute;
        top: 0;
        bottom: 0;
        inset-inline-start: var(--l);
        inset-inline-end: var(--r);
        border-radius: var(--g-r3);
        background-color: var(--g-ink);
      }
      .option {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 1ch;
        min-width: 0;
        height: 100%;
        padding: 0 1.5ch;
        font: inherit;
        font-size: 14px;
        font-weight: 700;
        color: var(--g-ink2);
        background-color: transparent;
        border: 0;
        border-radius: var(--g-r3);
        cursor: pointer;
      }
      /* A slash between two options, gone beside the chosen one. */
      .option + .option::before {
        content: "/" / "";
        position: absolute;
        inset-inline-start: -0.5ch;
        font-weight: 400;
        color: var(--g-ink3);
      }
      .option[aria-checked="true"]::before,
      .option[aria-checked="true"] + .option::before {
        visibility: hidden;
      }
      .track.xs .option {
        padding: 0 1ch;
        font-size: 11.5px;
      }
      .track.sm .option {
        font-size: 12.5px;
      }
      .track.lg .option {
        font-size: 15.5px;
      }
      .track.xl .option {
        font-size: 17px;
      }
      .text {
        display: block;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .option:hover {
        color: var(--g-ink);
      }
      .option[aria-checked="true"] {
        color: var(--g-on-a);
      }
      .option:focus-visible {
        outline-offset: -4px;
      }
      .option[aria-checked="true"]:focus-visible {
        outline-color: var(--g-on-a);
      }
      .badge {
        flex: none;
        padding: 0 0.6ch;
        font-size: 11px;
        font-weight: 800;
        white-space: nowrap;
        border: 1px dashed currentColor;
        border-radius: var(--g-r3);
      }
      @container (max-width: 340px) {
        .option {
          padding: 0 0.5ch;
          font-size: 12.5px;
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
    const [choice, setChoice] = useState(fromProps);
    // The page owns the starting choice: a new `selected` (or new options) moves the thumb.
    useEffect(() => {
      setChoice(fromProps);
    }, [fromProps]);

    const index = Math.min(choice, options.length - 1);
    const choose = (next: number) => {
      const option = options[next];
      if (option === undefined || next === index) return;
      setChoice(next);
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
