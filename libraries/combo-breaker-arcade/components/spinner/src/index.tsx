/**
 * Spinner (`cb-spinner`): work in progress with no known end.
 *
 * - three round tokens, in the accent and two play colors, each with a thick outline, that hop in
 *   turn like a game that is loading; under `prefers-reduced-motion` they stay put and only pulse,
 *   because the motion is the only sign that work goes on;
 * - an indeterminate `role="progressbar"` named by `label`, or by its own "Loading";
 *   `decorative` hides it from screen readers, for a spinner whose text next to it says the same;
 * - five sizes, by its width.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css } from "../../../shared/css";
import { sizeProp } from "../../../shared/sizes";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "cb-spinner",
  tag: "cb-spinner",
  title: "Spinner",
  description:
    "Work in progress with no known end: three outlined tokens in the accent and the play colors hop in turn, like a game that is loading.",
  props: {
    label: prop.string({
      maxLength: 60,
      description: "What is loading, read by screen readers.",
    }),
    size: sizeProp([16, 20, 28, 40, 56], "wide"),
    decorative: prop.boolean({
      description: "Hides the spinner from screen readers, when text next to it says the same.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: { spinner: { description: "The three tokens." } },
  cssVars: { ...CB_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    css`
      .dots {
        --w: 28px;
        display: block;
        width: var(--w);
        height: calc(var(--w) * 0.6);
      }
      .dots.xs {
        --w: 16px;
      }
      .dots.sm {
        --w: 20px;
      }
      .dots.lg {
        --w: 40px;
      }
      .dots.xl {
        --w: 56px;
      }
      svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      circle {
        fill: var(--g-a);
        stroke: var(--g-edge);
        stroke-width: 1.6;
        transform-box: fill-box;
        transform-origin: 50% 100%;
        animation: hop 0.9s var(--g-out) infinite;
      }
      circle:nth-child(2) {
        fill: var(--g-gum);
        animation-delay: 0.15s;
      }
      circle:nth-child(3) {
        fill: var(--g-lime);
        animation-delay: 0.3s;
      }
      @keyframes hop {
        0%,
        70%,
        100% {
          transform: translateY(0) scale(1, 1);
        }
        15% {
          transform: translateY(0) scale(1.15, 0.85);
        }
        38% {
          transform: translateY(-45%) scale(0.92, 1.08);
        }
      }
      @keyframes pulse {
        0%,
        100% {
          opacity: 0.35;
        }
        50% {
          opacity: 1;
        }
      }
      /* The only sign that work goes on: under reduced motion the tokens pulse in place. */
      @media (prefers-reduced-motion: reduce) {
        .cb circle {
          animation: pulse 1.8s linear infinite !important;
        }
      }
      @media (forced-colors: active) {
        circle {
          fill: CanvasText;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const name = givenText(props.label) ?? t("loading");
    const semantics = props.decorative
      ? { "aria-hidden": "true" as const }
      : { role: "progressbar" as const, "aria-label": name };
    return (
      <span class={rootClass(props.theme)}>
        <span
          class={props.size === "md" ? "dots" : `dots ${props.size}`}
          part={context.part("spinner")}
          {...semantics}
        >
          <svg viewBox="0 0 30 18" aria-hidden="true">
            <circle cx="5" cy="12" r="4" />
            <circle cx="15" cy="12" r="4" />
            <circle cx="25" cy="12" r="4" />
          </svg>
        </span>
      </span>
    );
  },
});
