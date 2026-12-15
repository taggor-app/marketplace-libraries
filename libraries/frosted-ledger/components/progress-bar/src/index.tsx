/**
 * Progress bar (`fl-progress-bar`): how far something is, as a track that fills.
 *
 * - a groove carved into the glass, with an edge at 3:1; the cobalt fill grows with a short
 *   settle, lit along its top;
 * - a full bar turns to the "good" color and a light sweeps across it once;
 * - a real `role="progressbar"` with its value; `decorative` hides it from screen readers, for
 *   a bar that repeats what the text next to it already says.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { shareOf } from "../../../shared/numbers";
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { sizeProp } from "../../../shared/sizes";

export default defineTaggorComponent({
  name: "fl-progress-bar",
  tag: "fl-progress-bar",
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
  cssVars: { ...FL_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .track {
        --p: 0;
        position: relative;
        height: 8px;
        overflow: hidden;
        border-radius: var(--g-pill);
        background-color: var(--g-well);
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1px var(--g-edge);
        outline: 1px solid transparent;
        outline-offset: -1px;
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
        box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.3);
        transform-origin: 0 50%;
        transform: translateX(calc((var(--p) - 1) * 100%));
        transition:
          transform 0.7s var(--g-spring),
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
          rgb(255 255 255 / 0.55) 50%,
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
          "track",
          props.size !== "md" && props.size,
          share >= 1 && "full",
        )}
        part={context.part("track")}
        ref={root}
        style={{ "--p": share.toFixed(4) }}
        {...semantics}
      >
        <div class="fill" part={context.part("fill")} />
      </div>
    );
  },
});
