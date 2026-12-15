/**
 * Spinner (`fl-spinner`): work in progress with no known end.
 *
 * - a ring carved into the glass, edge at 3:1, with a lit cobalt arc that runs around it, a
 *   little faster on the way down, like a hand on a dial; under `prefers-reduced-motion` it turns
 *   slowly and evenly, because it is the only sign that work is going on;
 * - a real `role="progressbar"` with no value, named by `label` (or "Loading" in the page's
 *   language); `decorative` hides it from screen readers when text next to it says the same;
 * - five sizes, from a spinner inside a line of text to one for a whole panel.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css } from "../../../shared/css";
import { sizeProp } from "../../../shared/sizes";
import { givenText } from "../../../shared/text";
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "fl-spinner",
  tag: "fl-spinner",
  title: "Spinner",
  description:
    "Work in progress with no known end: a lit cobalt arc runs around a ring carved into the glass.",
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
  parts: { spinner: { description: "The ring and its arc." } },
  cssVars: { ...FL_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    css`
      .ring {
        --d: 28px;
        position: relative;
        display: block;
        width: var(--d);
        height: var(--d);
        border-radius: 50%;
        background-color: var(--g-well);
        box-shadow:
          var(--g-well-in),
          inset 0 0 0 1px var(--g-edge);
        outline: 1px solid transparent;
        outline-offset: -1px;
      }
      .ring.xs {
        --d: 16px;
      }
      .ring.sm {
        --d: 20px;
      }
      .ring.lg {
        --d: 40px;
      }
      .ring.xl {
        --d: 56px;
      }
      .ring svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: visible;
        animation: turn 0.9s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
      }
      .arc {
        fill: none;
        stroke: var(--g-a);
        stroke-width: 3.2;
        stroke-linecap: round;
        stroke-dasharray: 26 100;
        filter: drop-shadow(0 0 1.5px var(--g-a-glow));
      }
      @keyframes turn {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .fl .ring svg {
          animation: turn 2.4s linear infinite !important;
        }
      }
      @media (forced-colors: active) {
        .arc {
          stroke: Highlight;
          filter: none;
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
          class={props.size === "md" ? "ring" : `ring ${props.size}`}
          part={context.part("spinner")}
          {...semantics}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle class="arc" cx="12" cy="12" r="9.2" pathLength={100} />
          </svg>
        </span>
      </span>
    );
  },
});
