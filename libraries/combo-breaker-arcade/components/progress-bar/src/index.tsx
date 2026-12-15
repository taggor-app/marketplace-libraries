/**
 * Progress bar (`cb-progress-bar`): how far something is, as an XP bar that fills.
 *
 * - a track sunk in a well with a thick outline, cut by ticks every tenth at the `lg` and `xl`
 *   sizes; the accent fill bounces to a new value;
 * - a bar that fills up turns lime and throws coins and stars (only when it fills on the page,
 *   never when it is already full as it mounts);
 * - a real `role="progressbar"` with its value; `decorative` hides it from screen readers, for
 *   a bar that repeats what the text next to it already says.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { Burst, burstStyles, useBurst } from "../../../shared/burst";
import { css, cx } from "../../../shared/css";
import { shareOf } from "../../../shared/numbers";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { sizeProp } from "../../../shared/sizes";

export default defineTaggorComponent({
  name: "cb-progress-bar",
  tag: "cb-progress-bar",
  title: "Progress bar",
  description:
    "An XP bar: a thick outlined track that fills with a bounce, ticked every tenth at the larger sizes; a bar that fills up turns lime and throws coins and stars.",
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
  cssVars: { ...CB_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    burstStyles,
    css`
      .root {
        position: relative;
      }
      .track {
        --p: 0;
        --h: 8px;
        position: relative;
        height: calc(var(--h) + 2 * var(--g-bw));
        overflow: hidden;
        border: var(--g-bw) solid var(--g-edge);
        border-radius: var(--g-pill);
        background-color: var(--g-well);
      }
      .track.xs {
        --h: 2px;
        border-width: 1.5px;
        height: calc(var(--h) + 3px);
      }
      .track.sm {
        --h: 4px;
        border-width: 1.5px;
        height: calc(var(--h) + 3px);
      }
      .track.lg {
        --h: 12px;
      }
      .track.xl {
        --h: 16px;
      }
      /* The ticks of an XP bar, every tenth, on the thicker bars. */
      .track.lg::after,
      .track.xl::after {
        content: "";
        position: absolute;
        inset: 0;
        background-image: repeating-linear-gradient(
          90deg,
          transparent 0 calc(10% - 2px),
          color-mix(in oklab, var(--g-edge) 40%, transparent) calc(10% - 2px) 10%
        );
        pointer-events: none;
      }
      .fill {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background-color: var(--g-a);
        box-shadow: inset 0 calc(var(--h) * 0.3) 0 color-mix(in oklab, #ffffff 26%, transparent);
        transform: translateX(calc((var(--p) - 1) * 100%));
        transition:
          transform 0.8s var(--g-pop),
          background-color 0.3s linear;
      }
      .track:dir(rtl) .fill {
        transform: translateX(calc((1 - var(--p)) * 100%));
      }
      .full .fill {
        background-color: var(--g-lime);
      }
      @media (forced-colors: active) {
        .fill {
          background-color: Highlight;
        }
      }
    `,
  ],
  render: (props, context) => {
    const root = useRef<HTMLDivElement>(null);
    const share = shareOf(props.progress, 0, props.max);
    const full = share >= 1;
    const payout = useBurst(full);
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
      <div class={rootClass(props.theme, "root")} ref={root}>
        <div
          class={cx("track", props.size !== "md" && props.size, full && "full")}
          part={context.part("track")}
          style={{ "--p": share.toFixed(4) }}
          {...semantics}
        >
          <div class="fill" part={context.part("fill")} />
        </div>
        <Burst play={payout} kind="mix" count={12} reach={40} />
      </div>
    );
  },
});
