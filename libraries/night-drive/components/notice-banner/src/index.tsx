/**
 * Notice banner (`nd-notice-banner`): a message that stays on the page until it is dealt with
 * (a toast, `nd-toast-stack`, is for the ones that pass).
 *
 * - four tones: `info`, `success`, `warning` and `danger`, each with its mark and its color; the
 *   mark draws itself as the banner comes in;
 * - `warning` and `danger` are announced at once (`role="alert"`), the others politely
 *   (`role="status"`);
 * - an optional action (a link or a `action` event) and, with `dismissible`, a close control
 *   that folds the banner away and emits `dismiss`;
 * - built from other Night Drive components: `nd-icon-button` (the close control).
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { Heading, levelProp } from "../../../shared/heading";
import { useSeen } from "../../../shared/motion";
import { EXPORT_PARTS } from "../../../shared/parts";
import { foldStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const TONES = ["info", "success", "warning", "danger"] as const;

/** The mark of each tone, on a 20 by 20 grid: its outline and what is drawn inside. */
const MARKS = {
  info: ["M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M10 9v5M10 6.2h.01"],
  success: ["M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M6.4 10.4l2.6 2.6 4.8-5.4"],
  warning: ["M10 2.8 18 16.6H2z", "M10 8v4M10 14.2h.01"],
  danger: ["M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M7.2 7.2l5.6 5.6M12.8 7.2l-5.6 5.6"],
} as const;

export default defineTaggorComponent({
  name: "nd-notice-banner",
  tag: "nd-notice-banner",
  title: "Notice banner",
  description:
    "A message that stays on the page: four tones with a mark that draws itself, an optional action and a close control that folds it away.",
  props: {
    tone: prop.enum({
      values: [...TONES],
      default: "info",
      description: "What kind of message it is: sets the mark, the color and how it is announced.",
    }),
    heading: prop.string({ maxLength: 120, description: "The message, in a few words." }),
    text: prop.string({ maxLength: 400, description: "A sentence or two under the heading." }),
    action: prop.string({
      maxLength: 40,
      description: "The text of the action; without it there is none.",
    }),
    actionLink: prop.url({
      description: "Makes the action a link to this address; the action event still fires.",
    }),
    dismissible: prop.boolean({ description: "Shows a close control that folds the banner away." }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    action: {
      description: "The visitor pressed the action.",
      detail: { type: "object", fields: { pressed: { type: "boolean" } }, required: ["pressed"] },
    },
    dismiss: {
      description: "The visitor closed the banner.",
      detail: {
        type: "object",
        fields: { dismissed: { type: "boolean" } },
        required: ["dismissed"],
      },
    },
  },
  parts: {
    banner: { description: "The banner." },
    mark: { description: "The mark of the tone." },
    action: { description: "The action." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    foldStyles,
    css`
      .root {
        --tone: var(--g-a-text);
        container-type: inline-size;
      }
      .root.success {
        --tone: var(--g-good);
      }
      .root.warning {
        --tone: var(--g-warn);
      }
      .root.danger {
        --tone: var(--g-bad);
      }
      .banner {
        position: relative;
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 14px 16px;
        overflow: hidden;
        border-radius: var(--g-r2);
        background-color: color-mix(in oklab, var(--tone) 9%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--tone) 34%, transparent);
      }
      /* A bar of the tone along the start edge. */
      .banner::before {
        content: "";
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        width: 4px;
        background-color: var(--tone);
      }
      .mark {
        flex: none;
        width: 22px;
        height: 22px;
        margin-top: 1px;
        fill: none;
        stroke: var(--tone);
        stroke-width: 1.7;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .mark path {
        stroke-dasharray: 1;
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.7s 0.15s var(--g-out);
      }
      .mark path + path {
        transition-delay: 0.55s;
        transition-duration: 0.4s;
      }
      .nd-wait .mark path {
        stroke-dashoffset: 1;
      }
      .body {
        flex: 1 1 auto;
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .h {
        margin: 0;
        font-size: 15px;
        font-weight: 650;
        line-height: 1.4;
      }
      .text {
        margin: 0;
        font-size: 14px;
        line-height: 1.5;
        color: var(--g-ink2);
        text-wrap: pretty;
      }
      .act {
        justify-self: start;
        margin-top: 6px;
        padding: 0;
        font: inherit;
        font-size: 14px;
        font-weight: 650;
        color: var(--tone);
        text-decoration: underline;
        text-decoration-thickness: 1.5px;
        text-underline-offset: 3px;
        background-color: transparent;
        border: 0;
        border-radius: 4px;
        cursor: pointer;
      }
      .act:hover {
        text-decoration-thickness: 2.5px;
      }
      .act:focus-visible {
        outline: 2px solid var(--tone);
        outline-offset: 3px;
      }
      .x {
        flex: none;
        margin-block: -6px;
        margin-inline: 0 -8px;
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const [gone, setGone] = useState(false);

    const heading = givenText(props.heading);
    const text = givenText(props.text);
    const action = givenText(props.action);
    const link = givenText(props.actionLink);
    const urgent = props.tone === "warning" || props.tone === "danger";
    const [outline, inside] = MARKS[props.tone];
    const act = {
      class: "act",
      part: part("action"),
      onClick: () => {
        emit("action", { pressed: true });
      },
    };

    return (
      <div
        class={rootClass(props.theme, seen, "root", props.tone !== "info" && props.tone)}
        ref={root}
      >
        <div class={cx("nd-fold", gone && "shut")} style={{ "--nd-fold": "0.45s" }}>
          <div>
            <div class="banner nd-rise" part={part("banner")} role={urgent ? "alert" : "status"}>
              <svg class="mark" part={part("mark")} viewBox="0 0 20 20" aria-hidden="true">
                <path d={outline} pathLength={1} />
                <path d={inside} pathLength={1} />
              </svg>
              <div class="body">
                {heading === undefined ? null : (
                  <Heading level={props.level} class="h">
                    {heading}
                  </Heading>
                )}
                {text === undefined ? null : <p class="text">{text}</p>}
                {action === undefined ? null : link === undefined ? (
                  <button type="button" {...act}>
                    {action}
                  </button>
                ) : (
                  <a href={link} {...act}>
                    {action}
                  </a>
                )}
              </div>
              {props.dismissible && !gone ? (
                <nd-icon-button
                  exportparts={EXPORT_PARTS["nd-icon-button"]}
                  class="x"
                  size="sm"
                  icon="close"
                  label={t("close")}
                  locale={locale}
                  {...on("nd-icon-button:press", () => {
                    setGone(true);
                    emit("dismiss", { dismissed: true });
                  })}
                >
                  {t("close")}
                </nd-icon-button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  },
});
