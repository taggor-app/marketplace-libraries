/**
 * Skeleton (`mm-skeleton`): a placeholder that stands where content is about to arrive, so the
 * page keeps its shape while it loads.
 *
 * - three shapes: lines of text (a paragraph whose last line is shorter), a circle (drawn as the
 *   ruled square of an `mm-user-avatar` of the same `size`) and a block (a picture, a card);
 * - hatched cells of ink; a block cursor steps across each line, one line a beat after the other,
 *   only while it is on screen (`useVisible`); under `prefers-reduced-motion` it stays still;
 * - hidden from screen readers: the page says it is loading where it loads (`aria-busy` on the
 *   region, a status), once, instead of every placeholder saying it;
 * - fills the width its element is given: the page sizes it as it sizes the content it stands for.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useVisible } from "../../../shared/motion";
import { sizeProp } from "../../../shared/sizes";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { lineWidths, MAX_LINES } from "./lines";

const SHAPES = ["line", "circle", "block"] as const;

export default defineTaggorComponent({
  name: "mm-skeleton",
  tag: "mm-skeleton",
  title: "Skeleton",
  description:
    "A placeholder for content on its way: hatched lines of text, an avatar square or a block, with a block cursor that steps across each line.",
  props: {
    shape: prop.enum({
      values: [...SHAPES],
      default: "line",
      description:
        "Lines of text, a circle (a picture of a person) or a block (a picture, a chart).",
    }),
    lines: prop.number({
      integer: true,
      min: 1,
      max: MAX_LINES,
      default: 1,
      description: "With line: how many lines; the last of several is shorter, like a paragraph.",
    }),
    size: sizeProp([24, 32, 44, 60, 88], "wide (with circle)"),
    height: prop.number({
      integer: true,
      min: 16,
      max: 1000,
      default: 120,
      description: "With block: how tall it is, in px.",
    }),
    theme: THEME_PROP,
  },
  parts: { bone: { description: "Each placeholder shape." } },
  cssVars: { ...MM_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        display: grid;
        gap: 10px;
      }
      /* A bone is a hatched cell of ink; while on screen a block cursor steps across it. */
      .bone {
        --i: 0;
        position: relative;
        display: block;
        overflow: hidden;
        background-image: repeating-linear-gradient(
          -45deg,
          var(--g-fill2) 0 2px,
          transparent 2px 5px
        );
        box-shadow: inset 0 0 0 1px var(--g-line);
      }
      .bone::after {
        content: "";
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        width: 12px;
        background-color: var(--g-ink3);
        opacity: 0;
        animation: cursor 1.8s steps(12, jump-none) infinite;
        animation-delay: calc(var(--i) * 150ms);
        animation-play-state: paused;
      }
      .root.run .bone::after {
        opacity: 1;
        animation-play-state: running;
      }
      @keyframes cursor {
        from {
          inset-inline-start: 0;
        }
        to {
          inset-inline-start: calc(100% - 12px);
        }
      }
      .line {
        width: var(--w, 100%);
        height: 12px;
        border-radius: var(--g-r3);
      }
      /* The circle stands for an avatar, which this library draws as a ruled square. */
      .circle {
        --d: 44px;
        width: var(--d);
        height: var(--d);
        border-radius: var(--g-r);
      }
      .circle.xs {
        --d: 24px;
      }
      .circle.sm {
        --d: 32px;
      }
      .circle.lg {
        --d: 60px;
      }
      .circle.xl {
        --d: 88px;
      }
      .circle::after {
        display: none;
      }
      .block {
        height: var(--h, 120px);
        border-radius: var(--g-r);
      }
    `,
  ],
  render: (props, context) => {
    const root = useRef<HTMLDivElement>(null);
    const visible = useVisible(root);
    const bone = context.part("bone");

    return (
      <div class={rootClass(props.theme, "root", visible && "run")} ref={root} aria-hidden="true">
        {props.shape === "circle" ? (
          <span class={cx("bone", "circle", props.size !== "md" && props.size)} part={bone} />
        ) : props.shape === "block" ? (
          <span class="bone block" part={bone} style={{ "--h": `${String(props.height)}px` }} />
        ) : (
          lineWidths(props.lines).map((width, at) => (
            <span
              key={at}
              class="bone line"
              part={bone}
              style={{ "--w": `${String(width)}%`, "--i": String(at) }}
            />
          ))
        )}
      </div>
    );
  },
});
