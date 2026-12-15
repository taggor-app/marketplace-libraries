/**
 * Button (`cb-button`): the call to action of Combo Breaker Arcade, an arcade key.
 *
 * - a chunky rounded cap with a thick outline sits on a hard edge; hover lifts it a pixel, a press
 *   pushes it all the way down onto the edge;
 * - an arrow icon hops ahead on hover, any other icon gives a small wiggle;
 * - `state` shows work in progress (the label folds away into three hopping dots) and its end (the
 *   key turns lime, a check draws itself and a few coins fly out), as the page tells it;
 * - three variants and the five sizes of the library; a real `<button>`, or an `<a>` with `link`;
 *   the button fills the width its element is given;
 * - `submit` makes a press submit the `<form>` the element is in, with the form's own validation,
 *   as a native submit button does;
 * - each state is announced to assistive technology, and every state rests on its final look
 *   under `prefers-reduced-motion` (no coins then).
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";
import { useState } from "preact/hooks";

import { Burst, burstStyles, useBurst } from "../../../shared/burst";
import { css, cx } from "../../../shared/css";
import { DrawnCheck, Icon, ICON_NAMES, iconStyles, Spinner } from "../../../shared/icons";
import { textsProp, useTexts } from "../../../shared/wording";
import { givenText } from "../../../shared/text";
import { CB_CSS_VARS, baseStyles, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { PHASES } from "./press";
import type { Phase } from "./press";

const VARIANTS = ["solid", "soft", "outline"] as const;
const SIDES = ["end", "start"] as const;

export default defineTaggorComponent({
  name: "cb-button",
  tag: "cb-button",
  title: "Button",
  description:
    "A call-to-action button shaped like an arcade key: it presses down onto its edge, an arrow hops ahead on hover, and work in progress folds into hopping dots, then a check and a few coins.",
  props: {
    label: prop.string({ maxLength: 60, description: "The button's text." }),
    variant: prop.enum({
      values: [...VARIANTS],
      default: "solid",
      description: "Solid accent, soft (a lime key) or outline.",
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
  cssVars: { ...CB_CSS_VARS },
  // A form-associated element, so `submit` can reach the form around it; it submits no value.
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    burstStyles,
    css`
      .root {
        position: relative;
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
        height: calc(var(--h) + var(--g-depth));
        padding: 0 calc(var(--h) * 0.5) var(--g-depth);
        font: inherit;
        font-family: var(--g-round);
        font-size: 16px;
        font-weight: 800;
        letter-spacing: 0.01em;
        text-decoration: none;
        white-space: nowrap;
        color: var(--g-on-a);
        background-color: transparent;
        border: 0;
        border-radius: var(--g-r2);
        cursor: pointer;
        transition:
          width 0.45s var(--g-spring),
          padding 0.45s var(--g-spring);
      }
      .btn.xs {
        --h: 28px;
        font-size: 13px;
      }
      .btn.sm {
        --h: 36px;
        font-size: 14.5px;
      }
      .btn.lg {
        --h: 56px;
        font-size: 18px;
      }
      .btn.xl {
        --h: 66px;
        font-size: 20px;
      }
      /* The edge under the key, and the cap on it. */
      .edge,
      .cap {
        position: absolute;
        inset-inline: 0;
        border: var(--g-bw) solid var(--g-edge);
        border-radius: inherit;
        pointer-events: none;
      }
      .edge {
        inset-block: var(--g-depth) 0;
        background-color: var(--g-edge);
      }
      .cap {
        inset-block: 0 var(--g-depth);
        background-color: var(--g-a);
        box-shadow:
          inset 0 -5px 0 var(--g-a-edge),
          var(--g-glare);
        transition:
          transform 0.07s ease-out,
          background-color 0.2s linear,
          box-shadow 0.07s ease-out;
      }
      .body,
      .mark {
        transition: transform 0.07s ease-out;
      }
      .btn:hover:not(.off) .cap,
      .btn:hover:not(.off) .body {
        transform: translateY(-1px);
      }
      .btn:active:not(.off) .cap,
      .btn:active:not(.off) .body,
      .btn:active:not(.off) .mark {
        transform: translateY(var(--g-depth));
      }
      .btn:active:not(.off) .cap {
        box-shadow: inset 0 -2px 0 var(--g-a-edge);
      }
      .btn.soft {
        color: var(--g-on-play);
      }
      .btn.soft .cap {
        background-color: var(--g-lime);
        box-shadow:
          inset 0 -5px 0 color-mix(in oklab, var(--g-lime) 62%, #000000),
          var(--g-glare);
      }
      .btn.outline {
        color: var(--g-ink);
      }
      .btn.outline .cap {
        background-color: var(--g-cap);
        box-shadow: inset 0 -5px 0 var(--g-well);
      }
      .btn.off {
        color: var(--g-ink3);
        cursor: not-allowed;
      }
      .btn.off .cap {
        inset-block: var(--g-depth) 0;
        background-color: var(--g-well);
        border-color: var(--g-line);
        box-shadow: none;
      }
      .btn.off .edge {
        visibility: hidden;
      }
      .btn.off .body {
        transform: translateY(calc(var(--g-depth) / 2));
      }
      .body {
        position: relative;
        display: grid;
        grid-template-columns: 1fr;
        transition:
          grid-template-columns 0.45s var(--g-spring),
          opacity 0.15s linear,
          transform 0.07s ease-out;
      }
      .fold {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5em;
        min-width: 0;
        overflow: hidden;
      }
      .fold.start {
        flex-direction: row-reverse;
      }
      .glyph {
        display: grid;
        font-size: 1.05em;
        transition: transform 0.35s var(--g-pop);
      }
      .btn:hover:not(.off) .glyph.slide {
        transform: translateX(calc(4px * var(--cb-dir)));
      }
      .btn:hover:not(.off) .glyph.slide.back {
        transform: translateX(calc(-4px * var(--cb-dir)));
      }
      .btn:hover:not(.off) .glyph.turn {
        transform: rotate(-12deg) scale(1.12);
      }
      .mark {
        position: absolute;
        inset: 0 0 var(--g-depth);
        display: grid;
        place-items: center;
        font-size: 1.45em;
        opacity: 0;
        transform: scale(0.4);
        transition:
          opacity 0.15s linear,
          transform 0.45s var(--g-pop);
        pointer-events: none;
      }
      .btn.busy,
      .btn.done {
        width: calc(var(--h) * 1.5);
        padding-inline: 0;
        cursor: default;
      }
      .btn.busy .body,
      .btn.done .body {
        grid-template-columns: 0fr;
        opacity: 0;
      }
      .btn.busy .mark.spin,
      .btn.done .mark.check {
        opacity: 1;
        transform: scale(1);
      }
      .btn.done {
        color: var(--g-on-play);
      }
      .btn.done .cap {
        background-color: var(--g-lime);
        box-shadow:
          inset 0 -5px 0 color-mix(in oklab, var(--g-lime) 62%, #000000),
          var(--g-glare);
      }
      @media (forced-colors: active) {
        .cap {
          border-color: ButtonText;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const [rest, setRest] = useState(0);
    const field = useFormField({ value: null });

    const isLink = props.link !== undefined;
    const phase: Phase = isLink ? "idle" : props.state;
    const idle = phase === "idle";
    const label = givenText(props.label) ?? "";
    const coins = useBurst(phase === "done");

    const press = (event: MouseEvent) => {
      if (props.disabled) {
        event.preventDefault();
        return;
      }
      if (!idle) return;
      // The folded button is narrower: the root keeps the resting width, so nothing around it moves.
      setRest(Math.ceil((event.currentTarget as HTMLElement).getBoundingClientRect().width));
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
        </span>
      );
    const inside = (
      <>
        <span class="edge" aria-hidden="true" />
        <span class="cap" aria-hidden="true" />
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
      <span
        class={rootClass(props.theme, "root")}
        style={idle || rest === 0 ? undefined : { minWidth: `${String(rest)}px` }}
      >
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
        <Burst play={coins} kind="coins" count={9} reach={46} />
        <span class="cb-sr" role="status">
          {phase === "busy" ? t("working") : phase === "done" ? t("done") : ""}
        </span>
      </span>
    );
  },
});
