/**
 * Skeleton (`cb-skeleton`): a placeholder that stands where content is about to arrive, so the
 * page keeps its shape while it loads.
 *
 * - three shapes: lines of text (a paragraph whose last line is shorter), a circle (the size and
 *   rounded-square shape of a `cb-user-avatar` of the same `size`) and a block (a picture, a
 *   chart, a card);
 * - arcade loading stripes march across it, a beat later on each line, only while it is on screen
 *   (`useVisible`); under `prefers-reduced-motion` they stand still;
 * - hidden from screen readers: the page says it is loading where it loads (`aria-busy` on the
 *   region, a status), once, instead of every placeholder saying it;
 * - fills the width its element is given: the page sizes it as it sizes the content it stands for.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useVisible } from "../../../shared/motion";
import { sizeProp } from "../../../shared/sizes";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { lineWidths, MAX_LINES } from "./lines";

const SHAPES = ["line", "circle", "block"] as const;

export default defineTaggorComponent({
  name: "cb-skeleton",
  tag: "cb-skeleton",
  title: "Skeleton",
  description:
    "A placeholder for content on its way: lines of text, an avatar tile or a block, in sunken wells where arcade loading stripes march along.",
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
  cssVars: { ...CB_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        --stripe: color-mix(in oklab, var(--g-a) 12%, transparent);
        display: grid;
        gap: 10px;
      }
      .bone {
        --i: 0;
        position: relative;
        display: block;
        overflow: hidden;
        background-color: var(--g-well);
        border: 2px solid color-mix(in oklab, var(--g-edge) 30%, transparent);
      }
      /* The loading stripes of an arcade screen: they march along, a beat later on each line. */
      .bone::after {
        content: "";
        position: absolute;
        inset: 0;
        background-image: repeating-linear-gradient(
          -45deg,
          transparent 0 10px,
          var(--stripe) 10px 20px
        );
        background-size: 28.28px 28.28px;
        animation: march 0.9s linear infinite;
        animation-delay: calc(var(--i) * -150ms);
        animation-play-state: paused;
      }
      .root.run .bone::after {
        animation-play-state: running;
      }
      @keyframes march {
        to {
          background-position: 28.28px 0;
        }
      }
      .line {
        width: var(--w, 100%);
        height: 14px;
        border-radius: var(--g-pill);
      }
      .circle {
        --d: 44px;
        width: var(--d);
        height: var(--d);
        border-radius: calc(var(--d) * 0.32);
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
