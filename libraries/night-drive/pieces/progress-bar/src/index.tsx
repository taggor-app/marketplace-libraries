/**
 * Progress bar (`nd-progress-bar`): how far something is, as a track that fills.
 *
 * - the fill moves to a new value with a spring and glows at its leading end;
 * - a full bar turns to the "good" color, and a bar that fills up gets a light that sweeps across
 *   it once (never when it is already full as it mounts);
 * - a real `role="progressbar"` with its value; `decorative` hides it from screen readers, for
 *   a bar that repeats what the text next to it already says.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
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
        border-radius: var(--g-pill);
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
      .sweep .fill::after {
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
    const share = shareOf(props.progress, 0, props.max);
    const full = share >= 1;
    // The sweep plays when the bar fills up, not when it is full from the start.
    const wasFull = useRef(full);
    const sweeps = useRef(false);
    if (!full) {
      wasFull.current = false;
      sweeps.current = false;
    } else if (!wasFull.current) {
      wasFull.current = true;
      sweeps.current = true;
    }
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
          "track",
          props.size !== "md" && props.size,
          full && "full",
          sweeps.current && "sweep",
        )}
        part={context.part("track")}
        style={{ "--p": share.toFixed(4) }}
        {...semantics}
      >
        <div class="fill" part={context.part("fill")} />
      </div>
    );
  },
});
