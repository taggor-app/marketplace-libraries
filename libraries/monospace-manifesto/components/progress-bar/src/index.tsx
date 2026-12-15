/**
 * Progress bar (`mm-progress-bar`): how far something is, as a track that fills.
 *
 * - a dotted rule between two end marks; the fill is a row of solid cells of ink, uncovered in
 *   steps;
 * - a full bar closes its gaps into one solid line and blinks twice: done is said by shape;
 * - a real `role="progressbar"` with its value; `decorative` hides it from screen readers, for
 *   a bar that repeats what the text next to it already says.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { shareOf } from "../../../shared/numbers";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { sizeProp } from "../../../shared/sizes";

export default defineTaggorComponent({
  name: "mm-progress-bar",
  tag: "mm-progress-bar",
  title: "Progress bar",
  description:
    "A dotted track between two end marks that fills with cells of ink in steps; a full bar closes into one solid line and blinks twice.",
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
  cssVars: { ...MM_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      /* The track: a dotted rule between two end marks, like [·········]. */
      .track {
        --p: 0;
        --cell: 8px;
        position: relative;
        height: 8px;
        border-inline: var(--g-bw) solid var(--g-ink);
        background-image: radial-gradient(circle, var(--g-ink3) 1px, transparent 1.4px);
        background-size: 5px 100%;
        background-repeat: repeat-x;
        background-position: 2px 50%;
      }
      .track.xs {
        --cell: 4px;
        height: 2px;
        background-size: 4px 100%;
      }
      .track.sm {
        --cell: 6px;
        height: 4px;
      }
      .track.lg {
        --cell: 10px;
        height: 12px;
      }
      .track.xl {
        --cell: 12px;
        height: 16px;
      }
      /* The fill is a row of solid cells of ink, uncovered in steps up to the value. */
      .fill {
        position: absolute;
        inset-block: 0;
        inset-inline: 2px;
        background-image: repeating-linear-gradient(
          90deg,
          var(--g-ink) 0 var(--cell),
          transparent var(--cell) calc(var(--cell) + 2px)
        );
        clip-path: inset(0 calc((1 - var(--p)) * 100%) 0 0);
        transition: clip-path var(--g-type);
      }
      .track:dir(rtl) .fill {
        background-image: repeating-linear-gradient(
          270deg,
          var(--g-ink) 0 var(--cell),
          transparent var(--cell) calc(var(--cell) + 2px)
        );
        clip-path: inset(0 0 0 calc((1 - var(--p)) * 100%));
      }
      /* A full bar closes its gaps into one solid line and blinks twice, dimming rather than
         vanishing, as soon as the fill lands. */
      .full .fill {
        background-image: none;
        background-color: var(--g-ink);
        animation: blink 0.16s 0.12s steps(1, end) 2;
      }
      @keyframes blink {
        50% {
          opacity: 0.4;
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
