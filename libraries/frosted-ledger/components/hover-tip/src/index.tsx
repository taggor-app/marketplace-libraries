/**
 * Hover tip (`fl-hover-tip`): a short note that shows next to a word or an info mark.
 *
 * - it shows on hover and on keyboard focus, and a press toggles it, so touch screens get it too;
 *   Escape hides it;
 * - the note is a pane of frosted glass in the browser's top layer, above, below or beside its
 *   mark, wherever there is room, and settles in with a short move; its blur reaches whatever the
 *   page has under it;
 * - with content in the default slot, that content is the mark (a term in a sentence, underlined
 *   with dots); without it, the mark is a small info button;
 * - the mark is a real button described by the note, so a screen reader reads both.
 */
import { defineTaggorComponent, prop, useSlot } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { Icon, iconStyles } from "../../../shared/icons";
import { popupStyles, usePopup, usePressOutside } from "../../../shared/popup";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const SIDES = ["above", "below", "start", "end"] as const;

export default defineTaggorComponent({
  name: "fl-hover-tip",
  tag: "fl-hover-tip",
  title: "Hover tip",
  description:
    "A short note next to a word or an info mark: it springs in on hover, focus or a press, on any side, wherever there is room.",
  props: {
    text: prop.string({ maxLength: 240, description: "The note." }),
    side: prop.enum({
      values: [...SIDES],
      default: "above",
      description:
        "The side the note prefers: above or below the mark, or before (start) or after (end) it in the reading direction. It takes the opposite side when there is no room.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  slots: {
    default: {
      description: "The word or phrase the note is about; without it an info button shows.",
    },
  },
  parts: {
    mark: { description: "What the note hangs from: the phrase or the info button." },
    tip: { description: "The note." },
  },
  cssVars: { ...FL_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    surfaceStyles,
    iconStyles,
    popupStyles,
    css`
      .fl {
        display: inline-block;
        font: inherit;
        color: inherit;
      }
      .mark {
        display: inline-flex;
        align-items: center;
        padding: 0;
        font: inherit;
        color: inherit;
        background-color: transparent;
        border: 0;
        border-radius: 4px;
        cursor: help;
      }
      .mark.word {
        text-decoration: underline dotted var(--g-ink3);
        text-decoration-thickness: 1.5px;
        text-underline-offset: 3px;
      }
      .mark.info {
        width: 22px;
        height: 22px;
        justify-content: center;
        font-size: 16px;
        color: var(--g-ink2);
        border-radius: var(--g-r3);
        transition:
          color 0.2s linear,
          background-color 0.2s linear;
      }
      .mark.info:hover,
      .mark.info[aria-expanded="true"] {
        color: var(--g-a-text);
        background-color: var(--g-a-soft);
      }
      .mark:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 2px;
      }
      .tip {
        max-width: min(280px, calc(100vw - 16px));
        padding: 8px 12px;
        white-space: normal;
        border-radius: var(--g-r3);
        text-align: start;
        text-wrap: pretty;
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part } = context;
    const root = useRef<HTMLSpanElement>(null);
    const mark = useRef<HTMLButtonElement>(null);
    const tip = useRef<HTMLSpanElement>(null);
    // The note shows while the mark is hovered or focused, or after a press pinned it.
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const [pinned, setPinned] = useState(false);
    const [hushed, setHushed] = useState(false);
    const worded = useSlot("default").hasContent;

    const text = givenText(props.text);
    const open = text !== undefined && !hushed && (hovered || focused || pinned);
    usePopup(mark, tip, open, { align: "center", side: props.side, gap: 8 });
    usePressOutside(root, pinned, () => {
      setPinned(false);
    });

    return (
      <span class={rootClass(props.theme)} ref={root}>
        <button
          type="button"
          class={cx("mark", worded ? "word" : "info")}
          part={part("mark")}
          ref={mark}
          aria-label={worded ? undefined : t("label")}
          aria-describedby={text === undefined ? undefined : "tip"}
          aria-expanded={open ? "true" : "false"}
          onPointerEnter={(event) => {
            // A touch has no hover: its press pins the note instead.
            if (event.pointerType !== "touch") setHovered(true);
            setHushed(false);
          }}
          onPointerLeave={() => {
            setHovered(false);
          }}
          onFocus={() => {
            setFocused(true);
            setHushed(false);
          }}
          onBlur={() => {
            setFocused(false);
            setPinned(false);
          }}
          onClick={() => {
            setPinned(!open || !pinned);
            setHushed(open && pinned);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !open) return;
            event.preventDefault();
            setPinned(false);
            setHushed(true);
          }}
        >
          {worded ? <slot /> : <Icon name="info" />}
        </button>
        <span
          class={cx("fl-pop", "fl-tip", "tip", open && "open")}
          part={part("tip")}
          ref={tip}
          id="tip"
          role="tooltip"
          popover="manual"
        >
          {text}
        </span>
      </span>
    );
  },
});
