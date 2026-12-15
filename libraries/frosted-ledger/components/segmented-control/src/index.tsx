/**
 * Segmented control (`fl-segmented-control`): two to five options in a well carved into the
 * glass. A raised pane of glass glides to the chosen one and stretches a little on the way: its
 * leading edge is quick, its trailing edge settles after it.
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
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { indexOfOption, MAX_OPTIONS, thumbInsets } from "./segments";
import type { Option } from "./segments";

export default defineTaggorComponent({
  name: "fl-segmented-control",
  tag: "fl-segmented-control",
  title: "Segmented control",
  description:
    "Two to five options in a pill track: a raised thumb glides to the chosen one and stretches on the way.",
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
  cssVars: { ...FL_CSS_VARS },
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
        border-radius: var(--g-r2);
        background-color: var(--g-well);
        -webkit-backdrop-filter: var(--g-frost);
        backdrop-filter: var(--g-frost);
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1px var(--g-edge);
        outline: 1px solid transparent;
        outline-offset: -1px;
      }
      .track.xs {
        --h: 28px;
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
      .thumb {
        position: absolute;
        top: 0;
        bottom: 0;
        inset-inline-start: var(--l);
        inset-inline-end: var(--r);
        border-radius: calc(var(--g-r2) - 4px);
        background-color: light-dark(#ffffff, rgb(255 255 255 / 0.16));
        box-shadow:
          var(--g-glare),
          0 0 0 1px var(--g-hair),
          0 2px 6px -1px rgb(10 20 50 / 0.28);
        transition:
          inset-inline-start 0.24s var(--g-out),
          inset-inline-end 0.18s var(--g-out);
      }
      .track.back .thumb {
        transition:
          inset-inline-start 0.18s var(--g-out),
          inset-inline-end 0.24s var(--g-out);
      }
      .option {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-width: 0;
        height: 100%;
        padding: 0 12px;
        font: inherit;
        font-size: 14.5px;
        font-weight: 600;
        letter-spacing: -0.005em;
        color: var(--g-ink2);
        background-color: transparent;
        border: 0;
        border-radius: calc(var(--g-r2) - 4px);
        cursor: pointer;
        transition: color 0.25s linear;
      }
      .track.xs .option {
        font-size: 12px;
      }
      .track.sm .option {
        font-size: 13px;
      }
      .track.lg .option {
        font-size: 16px;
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
        transition: transform 0.4s var(--g-spring);
      }
      .option:hover {
        color: var(--g-ink);
      }
      .option[aria-checked="true"] {
        color: var(--g-a-text);
      }
      .option:active .text {
        transform: scale(0.94);
      }
      .option:focus-visible {
        outline-offset: -2px;
      }
      .badge {
        flex: none;
        padding: 2px 7px;
        font-size: 11.5px;
        font-weight: 700;
        white-space: nowrap;
        border-radius: var(--g-pill);
        color: var(--g-on-a);
        background-color: var(--g-a);
        transition: transform 0.5s var(--g-spring);
      }
      .option[aria-checked="true"] .badge {
        transform: scale(1.05);
      }
      @container (max-width: 340px) {
        .option {
          padding: 0 4px;
          font-size: 13px;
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
          class={cx("track", props.size !== "md" && props.size, choice.back && "back")}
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
