/**
 * Skeleton (`nd-skeleton`): a placeholder that stands where content is about to arrive, so the
 * page keeps its shape while it loads.
 *
 * - three shapes: lines of text (a paragraph whose last line is shorter), a circle (the size of an
 *   `nd-user-avatar` of the same `size`) and a block (a picture, a chart, a card);
 * - a warm light sweeps across it, line after line like a wave, only while it is on screen
 *   (`useVisible`); under `prefers-reduced-motion` it stays still;
 * - hidden from screen readers: the page says it is loading where it loads (`aria-busy` on the
 *   region, a status), once, instead of every placeholder saying it;
 * - fills the width its element is given: the page sizes it as it sizes the content it stands for.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useSeen, useVisible } from "../../../shared/motion";
import { sizeProp } from "../../../shared/sizes";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { lineWidths, MAX_LINES } from "./lines";

const SHAPES = ["line", "circle", "block"] as const;

export default defineTaggorComponent({
  name: "nd-skeleton",
  tag: "nd-skeleton",
  title: "Skeleton",
  description:
    "A placeholder for content on its way: lines of text, a circle or a block, with a warm light that sweeps across in a wave.",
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
  cssVars: { ...ND_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        --sheen: light-dark(
          color-mix(in oklab, #ffffff 78%, transparent),
          color-mix(in oklab, #ffffff 10%, transparent)
        );
        --warm: color-mix(in oklab, var(--g-a) 9%, transparent);
        display: grid;
        gap: 10px;
        transition: opacity 0.5s var(--g-out);
      }
      .nd-wait.root {
        opacity: 0;
      }
      .bone {
        --i: 0;
        position: relative;
        display: block;
        overflow: hidden;
        background-color: var(--g-fill2);
      }
      /* The light: white at its heart with a trace of the accent, a beat later on each line. */
      .bone::after {
        content: "";
        position: absolute;
        inset: 0;
        background-image: linear-gradient(
          100deg,
          transparent 25%,
          var(--warm) 40%,
          var(--sheen) 50%,
          var(--warm) 60%,
          transparent 75%
        );
        background-size: 250% 100%;
        background-position: 130% 0;
        animation: sweep 1.6s var(--g-out) infinite;
        animation-delay: calc(var(--i) * 110ms);
        animation-play-state: paused;
      }
      .root.run .bone::after {
        animation-play-state: running;
      }
      @keyframes sweep {
        from {
          background-position: 130% 0;
        }
        to {
          background-position: -30% 0;
        }
      }
      .line {
        width: var(--w, 100%);
        height: 12px;
        border-radius: 6px;
      }
      .circle {
        --d: 44px;
        width: var(--d);
        height: var(--d);
        border-radius: 50%;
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
        border-radius: var(--g-r2);
      }
    `,
  ],
  render: (props, context) => {
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const visible = useVisible(root);
    const bone = context.part("bone");

    return (
      <div
        class={rootClass(props.theme, seen, "root", visible && "run")}
        ref={root}
        aria-hidden="true"
      >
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
