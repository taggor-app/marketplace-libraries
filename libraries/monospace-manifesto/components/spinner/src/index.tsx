/**
 * Spinner (`mm-spinner`): work in progress with no known end.
 *
 * - one character cell in the heaviest cut that turns `|`, `/`, `-`, `\`, a frame at a time,
 *   inside a pair of brackets;
 * - it keeps turning, slower, under reduced motion: it is the only sign that work goes on;
 * - a `role="progressbar"` with no value, named by `label` (or "Loading" through `texts`);
 *   `decorative` hides it from screen readers, when text next to it says the same;
 * - the five sizes of the library set the size of the characters.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css } from "../../../shared/css";
import { iconStyles, Spinner } from "../../../shared/icons";
import { sizeProp } from "../../../shared/sizes";
import { givenText } from "../../../shared/text";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "mm-spinner",
  tag: "mm-spinner",
  title: "Spinner",
  description:
    "Work in progress with no known end: one character cell between brackets where a bar turns around, a frame at a time.",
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
  parts: { spinner: { description: "The brackets and the turning cell." } },
  cssVars: { ...MM_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    css`
      /* Three cells wide: [, the turning one, ]. The size is the width of the three. */
      .cell {
        --s: 20px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: var(--s);
        height: var(--s);
        font-size: calc(var(--s) / 1.85);
        font-weight: 800;
        line-height: 1;
        white-space: pre;
        color: var(--g-ink);
      }
      .cell.xs {
        --s: 16px;
      }
      .cell.sm {
        --s: 20px;
      }
      .cell.md {
        --s: 28px;
      }
      .cell.lg {
        --s: 40px;
      }
      .cell.xl {
        --s: 56px;
      }
      .side {
        color: var(--g-ink3);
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
        <span class={`cell ${props.size}`} part={context.part("spinner")} {...semantics}>
          <span class="side" aria-hidden="true">
            [
          </span>
          <Spinner />
          <span class="side" aria-hidden="true">
            ]
          </span>
        </span>
      </span>
    );
  },
});
