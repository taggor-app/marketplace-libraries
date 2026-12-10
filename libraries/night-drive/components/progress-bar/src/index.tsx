/**
 * Progress bar (`nd-progress-bar`): how far something is, as a track that fills.
 *
 * - the fill grows with a spring, from empty on first sight, and glows at its leading end;
 * - a full bar turns to the "good" color and a light sweeps across it once;
 * - a real `role="progressbar"` with its value; `decorative` hides it from screen readers, for
 *   a bar that repeats what the text next to it already says.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { useSeen } from "../../../shared/motion";
import { shareOf } from "../../../shared/numbers";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { sizeProp } from "../../../shared/sizes";

export default defineTaggorComponent({
  name: "nd-progress-bar",
  tag: "nd-progress-bar",
  title: "Progress bar",
  description:
    "A track that fills with a spring; a full bar turns green and a light sweeps across it once.",
  props: {
    progress: prop.number({ min: 0, max: 1e9, default: 0, description: "How far it is." }),
    max: prop.number({ min: 0, max: 1e9, default: 100, description: "The value of a full bar." }),
    label: prop.string({
      maxLength: 80,
      description: "What is progressing, read by screen readers.",
    }),
    valueText: prop.string({
      maxLength: 120,
      description: "What a screen reader reads as the value, like $12 to go.",
    }),
    size: sizeProp([2, 4, 8, 12, 16], "thick"),
    decorative: prop.boolean({
      description: "Hides the bar from screen readers, when text next to it says the same.",
    }),
    theme: THEME_PROP,
  },
  parts: {
    track: { description: "The track." },
    fill: { description: "The filled part." },
  },
  cssVars: { ...ND_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .track {
        --p: 0;
        position: relative;
        height: 8px;
        overflow: hidden;
        border-radius: 999px;
        background-color: var(--g-fill2);
      }
      .track.xs {
        height: 2px;
      }
      .track.sm {
        height: 4px;
      }
      .track.lg {
        height: 12px;
      }
      .track.xl {
        height: 16px;
      }
      .fill {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background-color: var(--g-a);
        background-image: linear-gradient(
          90deg,
          transparent 60%,
          color-mix(in oklab, #ffffff 34%, transparent)
        );
        transform-origin: 0 50%;
        transform: translateX(calc((var(--p) - 1) * 100%));
        transition:
          transform 0.9s var(--g-spring),
          background-color 0.4s linear;
      }
      .track:dir(rtl) .fill {
        transform: translateX(calc((1 - var(--p)) * 100%));
      }
      .full .fill {
        background-color: var(--g-good);
      }
      .full .fill::after {
        content: "";
        position: absolute;
        inset: 0;
        background-image: linear-gradient(
          100deg,
          transparent 30%,
          color-mix(in oklab, #ffffff 60%, transparent) 50%,
          transparent 70%
        );
        animation: sweep 1.1s var(--g-out) 0.5s both;
      }
      @keyframes sweep {
        from {
          transform: translateX(-100%);
        }
        to {
          transform: translateX(100%);
        }
      }
    `,
  ],
  render: (props, context) => {
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const share = shareOf(props.progress, 0, props.max);
    const semantics = props.decorative
      ? { "aria-hidden": "true" as const }
      : {
          role: "progressbar" as const,
          "aria-label": props.label,
          "aria-valuemin": 0,
          "aria-valuemax": props.max,
          "aria-valuenow": Math.min(props.progress, props.max),
          "aria-valuetext": props.valueText,
        };
    return (
      <div
        class={rootClass(
          props.theme,
          seen,
          "track",
          props.size !== "md" && props.size,
          share >= 1 && seen && "full",
        )}
        part={context.part("track")}
        ref={root}
        style={{ "--p": (seen ? share : 0).toFixed(4) }}
        {...semantics}
      >
        <div class="fill" part={context.part("fill")} />
      </div>
    );
  },
});
