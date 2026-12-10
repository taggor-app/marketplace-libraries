/**
 * Disclosure row (`nd-disclosure-row`): a heading that opens and closes the text under it.
 *
 * - the row opens with a spring: the height comes from a grid row going from `0fr` to `1fr`
 *   (nothing is measured in JS), the text rises into place, an accent line draws down its side
 *   and the plus turns into a minus inside a badge that fills with the accent;
 * - a light follows the pointer inside the row;
 * - the WAI-ARIA disclosure pattern: a heading with a real `<button>` and `aria-expanded`, a
 *   labelled region for the text, and a closed text out of reach of assistive technology;
 * - `open` from the page moves it; a press by the visitor emits `toggle`;
 * - the text by `text`, or any content (links, lists, pictures) written inside the element: it
 *   stays in the page, so it takes the site's own styles and reads without scripts;
 * - focusing the element focuses its button, so a list of rows can move the focus between them.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { followLight, useSeen } from "../../../shared/motion";
import { useOwnedState } from "../../../shared/state";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

export default defineTaggorComponent({
  name: "nd-disclosure-row",
  tag: "nd-disclosure-row",
  title: "Disclosure row",
  description:
    "A heading that opens the text under it with a spring: the text rises in, an accent line draws down its side and the plus turns into a minus.",
  props: {
    heading: prop.string({
      maxLength: 120,
      description: "The heading, which is the button.",
    }),
    text: prop.string({
      maxLength: 600,
      description: "The text the row discloses; content written inside the element replaces it.",
    }),
    open: prop.boolean({ description: "Whether the row is open." }),
    level: levelProp(3),
    theme: THEME_PROP,
  },
  events: {
    toggle: {
      description: "The visitor opened or closed the row.",
      detail: { type: "object", fields: { open: { type: "boolean" } }, required: ["open"] },
      composed: false,
    },
  },
  slots: {
    default: {
      description: "The content of the panel (links, lists, pictures), in place of the text.",
    },
  },
  parts: {
    row: { description: "The row." },
    button: { description: "The button that opens and closes the row." },
    panel: { description: "The text the row discloses." },
  },
  cssVars: { ...ND_CSS_VARS },
  delegatesFocus: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      :host {
        container-type: inline-size;
      }
      .root {
        --mx: 50%;
        --my: 50%;
        position: relative;
        overflow: hidden;
        border-radius: var(--g-r2);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        transition:
          opacity 0.5s var(--g-out),
          transform 0.7s var(--g-spring),
          background-color 0.3s linear,
          box-shadow 0.3s linear;
        transition-delay: calc(var(--nd-i, 0) * 70ms), calc(var(--nd-i, 0) * 70ms), 0s, 0s;
      }
      .root.nd-wait {
        opacity: 0;
        transform: translateY(16px);
      }
      .root.open {
        background-color: color-mix(in oklab, var(--g-a) 7%, var(--g-fill));
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-a) 34%, var(--g-line));
      }
      .light {
        position: absolute;
        inset: 0;
        background-image: radial-gradient(
          240px circle at var(--mx) var(--my),
          var(--g-a-soft),
          transparent 70%
        );
        opacity: 0;
        transition: opacity 0.35s var(--g-out);
        pointer-events: none;
      }
      .root:hover .light {
        opacity: 1;
      }
      .bar {
        position: absolute;
        inset: 14px auto 14px 0;
        width: 3px;
        border-radius: 0 3px 3px 0;
        background-color: var(--g-a);
        transform: scaleY(0);
        transform-origin: 50% 0;
        transition: transform 0.3s var(--g-out);
      }
      .root.open .bar {
        transform: scaleY(1);
        transition: transform 0.7s 0.08s var(--g-spring);
      }
      .head {
        position: relative;
        margin: 0;
        font-size: 16px;
      }
      .btn {
        display: grid;
        grid-template-columns: 1fr auto;
        align-items: center;
        gap: 14px;
        width: 100%;
        min-height: 60px;
        padding: 12px 0;
        padding-inline: 20px 14px;
        font: inherit;
        font-size: 16px;
        font-weight: 620;
        letter-spacing: -0.01em;
        line-height: 1.3;
        text-align: start;
        color: var(--g-ink);
        background-color: transparent;
        border: 0;
        border-radius: var(--g-r2);
        cursor: pointer;
      }
      .btn:focus-visible {
        outline-offset: -3px;
      }
      .sign {
        position: relative;
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        color: var(--g-ink2);
        background-color: var(--g-fill2);
        transition:
          transform 0.6s var(--g-spring),
          background-color 0.3s linear,
          color 0.3s linear;
      }
      .btn:hover .sign {
        color: var(--g-ink);
        transform: scale(1.08);
      }
      .btn:active .sign {
        transform: scale(0.9);
        transition-duration: 0.12s;
      }
      .root.open .sign {
        color: var(--g-on-a);
        background-color: var(--g-a);
        transform: rotate(180deg);
      }
      .sign i {
        position: absolute;
        width: 13px;
        height: 2px;
        border-radius: 2px;
        background-color: currentColor;
        transition: transform 0.6s var(--g-spring);
      }
      .sign i + i {
        transform: rotate(90deg);
      }
      .root.open .sign i + i {
        transform: rotate(0deg) scaleX(0.4);
      }
      .fold {
        position: relative;
        display: grid;
        grid-template-rows: 0fr;
        transition: grid-template-rows 0.4s var(--g-out);
      }
      .root.open .fold {
        grid-template-rows: 1fr;
        transition: grid-template-rows 0.65s var(--g-spring);
      }
      .panel {
        min-height: 0;
        overflow: hidden;
        visibility: hidden;
        transition: visibility 0s linear 0.4s;
      }
      .root.open .panel {
        visibility: visible;
        transition-delay: 0s;
      }
      .text {
        margin: 0;
        padding-block: 0 20px;
        padding-inline: 20px 60px;
        font-size: 15px;
        line-height: 1.55;
        color: var(--g-ink2);
        opacity: 0;
        transform: translateY(-10px);
        transition:
          opacity 0.2s linear,
          transform 0.4s var(--g-out);
      }
      /* Content of the page: its own styles hold, only the outer margins give way to the panel's. */
      ::slotted(:first-child) {
        margin-top: 0;
      }
      ::slotted(:last-child) {
        margin-bottom: 0;
      }
      .text p {
        margin: 0;
      }
      .root.open .text {
        opacity: 1;
        transform: translateY(0);
        transition:
          opacity 0.4s 0.1s linear,
          transform 0.7s 0.05s var(--g-spring);
      }
      @container (max-width: 420px) {
        .btn {
          min-height: 56px;
          padding-inline-start: 16px;
          font-size: 15px;
        }
        .text {
          padding-block: 0 18px;
          padding-inline: 16px;
          font-size: 14px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    // The page (or the list around the row) owns the state: a new `open` moves the row.
    const [open, setOpen] = useOwnedState(props.open);

    return (
      <div
        class={rootClass(props.theme, seen, "root", open && "open")}
        part={part("row")}
        ref={root}
        onPointerMove={followLight}
      >
        <span class="light" aria-hidden="true" />
        <span class="bar" aria-hidden="true" />
        <Heading level={props.level} class="head">
          <button
            type="button"
            class="btn"
            part={part("button")}
            id="button"
            aria-expanded={open ? "true" : "false"}
            aria-controls="panel"
            onClick={() => {
              setOpen(!open);
              emit("toggle", { open: !open });
            }}
          >
            <span>{props.heading}</span>
            <span class="sign" aria-hidden="true">
              <i />
              <i />
            </span>
          </button>
        </Heading>
        <div class="fold">
          <div class="panel" part={part("panel")} id="panel" role="region" aria-labelledby="button">
            <div class="text">
              <slot>
                <p>{props.text}</p>
              </slot>
            </div>
          </div>
        </div>
      </div>
    );
  },
});
