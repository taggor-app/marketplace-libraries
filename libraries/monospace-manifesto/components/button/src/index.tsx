/**
 * Button (`mm-button`): the call to action of Monospace Manifesto.
 *
 * - a block of ink with the label in the heaviest cut; on hover and focus a pair of brackets
 *   closes in around the label, one character at a time;
 * - an arrow icon jumps out by one side while its twin jumps in from the other;
 * - `state` shows work in progress (the label gives its place to a turning-bar spinner) and its end
 *   (a check that draws itself in steps), as the page tells it; the width never changes;
 * - three variants and the five sizes of the library; a real `<button>`, or an `<a>` with `link`;
 *   the button fills the width its element is given;
 * - `submit` makes a press submit the `<form>` the element is in, with the form's own
 *   validation, as a native submit button does;
 * - each state is announced to assistive technology, and every state rests on its final look
 *   under `prefers-reduced-motion`.
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { DrawnCheck, Icon, ICON_NAMES, iconStyles, Spinner } from "../../../shared/icons";
import { textsProp, useTexts } from "../../../shared/wording";
import { givenText } from "../../../shared/text";
import { MM_CSS_VARS, baseStyles, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { PHASES } from "./press";
import type { Phase } from "./press";

const VARIANTS = ["solid", "soft", "outline"] as const;
const SIDES = ["end", "start"] as const;

export default defineTaggorComponent({
  name: "mm-button",
  tag: "mm-button",
  title: "Button",
  description:
    "A call-to-action button: brackets close in around the label on hover, an arrow icon jumps a character, and work in progress gives the label's place to a turning-bar spinner, then a check.",
  props: {
    label: prop.string({ maxLength: 60, description: "The button's text." }),
    variant: prop.enum({
      values: [...VARIANTS],
      default: "solid",
      description: "Solid accent, soft tint or outline.",
    }),
    size: sizeProp(CONTROL_PX, "tall"),
    icon: prop.enum({
      values: [...ICON_NAMES, "none"],
      default: "none",
      description: "The icon next to the text, if any.",
    }),
    iconSide: prop.enum({
      values: [...SIDES],
      default: "end",
      description: "Whether the icon sits after the text (end) or before it (start).",
    }),
    link: prop.url({
      description: "Makes the button a link to this address (state is ignored).",
    }),
    state: prop.enum({
      values: [...PHASES],
      default: "idle",
      description: "What the button shows: idle, busy (a spinner) or done (a check).",
    }),
    submit: prop.boolean({ description: "A press submits the form the button is in." }),
    disabled: prop.boolean({ description: "The button cannot be pressed." }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    press: {
      description: "The visitor pressed the button.",
      detail: { type: "object", fields: {} },
      composed: false,
    },
  },
  parts: { button: { description: "The button." } },
  cssVars: { ...MM_CSS_VARS },
  // A form-associated element, so `submit` can reach the form around it; it submits no value.
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    css`
      .root {
        display: grid;
      }
      .btn {
        --h: 46px;
        position: relative;
        justify-self: center;
        display: inline-grid;
        place-items: center;
        width: 100%;
        min-width: var(--h);
        height: var(--h);
        padding: 0 2ch;
        font: inherit;
        font-size: 14.5px;
        font-weight: 800;
        text-decoration: none;
        white-space: nowrap;
        color: var(--g-on-a);
        background-color: var(--g-a);
        border: var(--g-bw) solid var(--g-a);
        border-radius: var(--g-r);
        cursor: pointer;
      }
      .btn.xs {
        --h: 28px;
        padding: 0 1ch;
        font-size: 12px;
      }
      .btn.sm {
        --h: 36px;
        padding: 0 1.5ch;
        font-size: 13px;
      }
      .btn.lg {
        --h: 56px;
        padding: 0 2.5ch;
        font-size: 16px;
      }
      .btn.xl {
        --h: 66px;
        padding: 0 3ch;
        font-size: 18px;
      }
      .btn:active:not(.off) {
        translate: 0 1px;
      }
      .btn.soft {
        color: var(--g-ink);
        background-color: var(--g-fill2);
        border-color: transparent;
      }
      .btn.soft:hover:not(.off) {
        background-color: var(--g-a-hover);
      }
      .btn.outline {
        color: var(--g-ink);
        background-color: transparent;
      }
      .btn.off {
        color: var(--g-ink3);
        background-color: transparent;
        border-style: dashed;
        border-color: var(--g-ink3);
        text-decoration: line-through;
        cursor: not-allowed;
      }
      .body {
        display: grid;
      }
      .fold {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 1ch;
        min-width: 0;
      }
      .fold.start {
        flex-direction: row-reverse;
      }
      /* The brackets: they close in around the label, a character at a time. */
      .fold::before,
      .fold::after {
        display: inline-block;
        opacity: 0;
        transition:
          opacity var(--g-snap),
          translate var(--g-snap);
      }
      .fold::before {
        content: "[" / "";
        translate: calc(-1ch * var(--mm-dir)) 0;
      }
      .fold::after {
        content: "]" / "";
        translate: calc(1ch * var(--mm-dir)) 0;
      }
      .fold.start::before {
        content: "]" / "";
        translate: calc(1ch * var(--mm-dir)) 0;
      }
      .fold.start::after {
        content: "[" / "";
        translate: calc(-1ch * var(--mm-dir)) 0;
      }
      .btn:not(.off):hover .fold::before,
      .btn:not(.off):hover .fold::after,
      .btn:focus-visible .fold::before,
      .btn:focus-visible .fold::after {
        opacity: 1;
        translate: 0 0;
      }
      .glyph {
        position: relative;
        display: grid;
        width: 1em;
        height: 1em;
        overflow: hidden;
      }
      .glyph .mm-icon {
        grid-area: 1 / 1;
        transition: transform var(--g-snap);
      }
      .glyph.slide .mm-icon + .mm-icon {
        transform: translateX(calc(-130% * var(--mm-dir)));
      }
      .btn:hover:not(.off) .glyph.slide .mm-icon {
        transform: translateX(calc(130% * var(--mm-dir)));
      }
      .btn:hover:not(.off) .glyph.slide .mm-icon + .mm-icon {
        transform: translateX(0);
      }
      .glyph.slide.back .mm-icon + .mm-icon {
        transform: translateX(calc(130% * var(--mm-dir)));
      }
      .btn:hover:not(.off) .glyph.slide.back .mm-icon {
        transform: translateX(calc(-130% * var(--mm-dir)));
      }
      .btn:hover:not(.off) .glyph.slide.back .mm-icon + .mm-icon {
        transform: translateX(0);
      }
      .btn:hover:not(.off) .glyph.turn .mm-icon {
        transform: rotate(90deg);
      }
      .mark {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: 1.3em;
        visibility: hidden;
        pointer-events: none;
      }
      .btn.busy,
      .btn.done {
        cursor: default;
      }
      .btn.busy .body,
      .btn.done .body {
        visibility: hidden;
      }
      .btn.busy .mark.spin,
      .btn.done .mark.check {
        visibility: visible;
      }
      /* Done is said by the check; a faint ring around the button confirms it for a moment. */
      .btn.done {
        animation: flash 0.16s steps(2, jump-end);
      }
      @keyframes flash {
        from {
          box-shadow: 0 0 0 3px var(--g-line);
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const field = useFormField({ value: null });

    const isLink = props.link !== undefined;
    const phase: Phase = isLink ? "idle" : props.state;
    const idle = phase === "idle";
    const label = givenText(props.label) ?? "";

    const press = (event: MouseEvent) => {
      if (props.disabled) {
        event.preventDefault();
        return;
      }
      if (!idle) return;
      emit("press", {});
      if (props.submit && !isLink) field.requestSubmit();
    };

    const classes = cx(
      "btn",
      props.variant !== "solid" && props.variant,
      props.size !== "md" && props.size,
      !idle && phase,
      props.disabled && "off",
    );
    const slides = props.icon === "arrow-right" || props.icon === "arrow-left";
    const glyph =
      props.icon === "none" ? null : (
        <span
          class={cx("glyph", slides ? "slide" : "turn", props.icon === "arrow-left" && "back")}
          aria-hidden="true"
        >
          <Icon name={props.icon} />
          {slides ? <Icon name={props.icon} /> : null}
        </span>
      );
    const inside = (
      <>
        <span class="body">
          <span class={cx("fold", props.iconSide === "start" && "start")}>
            <span>{label}</span>
            {glyph}
          </span>
        </span>
        <span class="mark spin">
          <Spinner />
        </span>
        <span class="mark check">
          <DrawnCheck on={phase === "done"} />
        </span>
      </>
    );

    return (
      <span class={rootClass(props.theme, "root")}>
        {isLink ? (
          <a
            class={classes}
            part={part("button")}
            href={props.disabled ? undefined : props.link}
            aria-disabled={props.disabled ? "true" : undefined}
            onClick={press}
          >
            {inside}
          </a>
        ) : (
          <button
            type="button"
            class={classes}
            part={part("button")}
            disabled={props.disabled || field.disabled}
            aria-busy={phase === "busy" ? "true" : undefined}
            onClick={press}
          >
            {inside}
          </button>
        )}
        <span class="mm-sr" role="status">
          {phase === "busy" ? t("working") : phase === "done" ? t("done") : ""}
        </span>
      </span>
    );
  },
});
