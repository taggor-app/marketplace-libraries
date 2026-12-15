/**
 * Button (`fl-button`): the call to action of Frosted Ledger.
 *
 * - a pane of cobalt (solid), frosted glass (soft) or clear glass with an edge (outline): it lifts
 *   a pixel under the pointer, a soft light follows the pointer across it, and a press sinks it
 *   into the glass;
 * - an arrow icon leaves by one side while its twin comes in from the other on hover;
 * - `state` shows work in progress (the label folds away into a spinner) and its end (a check
 *   that draws itself), as the page tells it;
 * - three variants and the five sizes of the library from the same tokens; a real `<button>`, or
 *   an `<a>` with `link`; the button fills the width its element is given;
 * - `submit` makes a press submit the `<form>` the element is in, with the form's own
 *   validation, as a native submit button does;
 * - each state is announced to assistive technology, and every state rests on its final look
 *   under `prefers-reduced-motion`.
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";
import { useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { DrawnCheck, Icon, ICON_NAMES, iconStyles, Spinner } from "../../../shared/icons";
import { textsProp, useTexts } from "../../../shared/wording";
import { pointerSpot } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { FL_CSS_VARS, baseStyles, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { PHASES } from "./press";
import type { Phase } from "./press";

const VARIANTS = ["solid", "soft", "outline"] as const;
const SIDES = ["end", "start"] as const;

export default defineTaggorComponent({
  name: "fl-button",
  tag: "fl-button",
  title: "Button",
  description:
    "A call-to-action button: a light follows the pointer, an arrow icon slides on hover, and work in progress folds the label into a spinner and then a drawn check.",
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
  cssVars: { ...FL_CSS_VARS },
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
        --mx: 50%;
        --my: 50%;
        position: relative;
        justify-self: center;
        display: inline-grid;
        place-items: center;
        width: 100%;
        min-width: var(--h);
        height: var(--h);
        padding: 0 calc(var(--h) * 0.48);
        overflow: hidden;
        font: inherit;
        font-size: 15.5px;
        font-weight: 620;
        letter-spacing: -0.005em;
        text-decoration: none;
        white-space: nowrap;
        color: var(--g-on-a);
        background-color: var(--g-a);
        border: 0;
        border-radius: var(--g-r2);
        box-shadow:
          inset 0 1px 0 rgb(255 255 255 / 0.28),
          inset 0 -1px 0 rgb(0 0 0 / 0.18),
          0 1px 2px rgb(10 30 90 / 0.25),
          0 8px 18px -8px var(--g-a-glow);
        outline: 1px solid transparent;
        outline-offset: -1px;
        cursor: pointer;
        transition:
          transform 0.35s var(--g-spring),
          width 0.5s var(--g-spring),
          padding 0.5s var(--g-spring),
          box-shadow 0.3s var(--g-out),
          background-color 0.3s var(--g-out);
      }
      .btn.xs {
        --h: 28px;
        font-size: 13px;
      }
      .btn.sm {
        --h: 36px;
        font-size: 14px;
      }
      .btn.lg {
        --h: 56px;
        font-size: 17px;
      }
      .btn.xl {
        --h: 66px;
        font-size: 18.5px;
      }
      /* The pane lifts a pixel under the pointer and sinks into the glass when pressed. */
      .btn:hover:not(.off) {
        transform: translateY(-1px);
      }
      .btn:active:not(.off) {
        transform: translateY(0);
        box-shadow:
          inset 0 2px 4px rgb(0 0 0 / 0.3),
          0 1px 1px rgb(10 30 90 / 0.2);
        transition-duration: 0.12s;
      }
      /* Soft: a pane of frosted glass with the ink on it. */
      .btn.soft {
        color: var(--g-ink);
        background-color: var(--g-pane-hi);
        -webkit-backdrop-filter: var(--g-frost);
        backdrop-filter: var(--g-frost);
        box-shadow:
          var(--g-glare),
          0 0 0 1px var(--g-hair),
          0 2px 6px -2px light-dark(rgb(20 40 90 / 0.18), rgb(0 0 0 / 0.5));
      }
      .btn.soft:hover:not(.off) {
        box-shadow:
          var(--g-glare),
          0 0 0 1px color-mix(in oklab, var(--g-a) 50%, transparent),
          0 6px 14px -6px light-dark(rgb(20 40 90 / 0.28), rgb(0 0 0 / 0.6));
      }
      /* Outline: clear glass, only the control's edge. */
      .btn.outline {
        color: var(--g-ink);
        background-color: transparent;
        box-shadow: inset 0 0 0 1px var(--g-edge);
      }
      .btn.outline:hover:not(.off) {
        background-color: var(--g-pane);
        box-shadow:
          inset 0 0 0 1px var(--g-a),
          var(--g-glare);
      }
      .btn.soft:active:not(.off),
      .btn.outline:active:not(.off) {
        box-shadow: var(--g-press);
      }
      .btn.off {
        color: var(--g-ink3);
        background-color: var(--g-well);
        box-shadow: inset 0 0 0 1px var(--g-line);
        cursor: not-allowed;
      }
      .light {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background-image: radial-gradient(
          circle at var(--mx) var(--my),
          rgb(255 255 255 / 0.22),
          transparent 60%
        );
        opacity: 0;
        transition: opacity 0.35s var(--g-out);
        pointer-events: none;
      }
      .btn.outline .light {
        background-image: radial-gradient(
          circle at var(--mx) var(--my),
          var(--g-a-soft),
          transparent 62%
        );
      }
      .btn:hover:not(.off) .light {
        opacity: 1;
      }
      .body {
        position: relative;
        display: grid;
        grid-template-columns: 1fr;
        transition:
          grid-template-columns 0.5s var(--g-spring),
          opacity 0.2s linear;
      }
      .fold {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.55em;
        min-width: 0;
        overflow: hidden;
      }
      .fold.start {
        flex-direction: row-reverse;
      }
      .glyph {
        position: relative;
        display: grid;
        width: 1em;
        height: 1em;
        overflow: hidden;
      }
      .glyph .fl-icon {
        grid-area: 1 / 1;
        transition: transform 0.45s var(--g-spring);
      }
      .glyph.slide .fl-icon + .fl-icon {
        transform: translateX(calc(-130% * var(--fl-dir)));
      }
      .btn:hover:not(.off) .glyph.slide .fl-icon {
        transform: translateX(calc(130% * var(--fl-dir)));
      }
      .btn:hover:not(.off) .glyph.slide .fl-icon + .fl-icon {
        transform: translateX(0);
      }
      .glyph.slide.back .fl-icon + .fl-icon {
        transform: translateX(calc(130% * var(--fl-dir)));
      }
      .btn:hover:not(.off) .glyph.slide.back .fl-icon {
        transform: translateX(calc(-130% * var(--fl-dir)));
      }
      .btn:hover:not(.off) .glyph.slide.back .fl-icon + .fl-icon {
        transform: translateX(0);
      }
      .btn:hover:not(.off) .glyph.turn .fl-icon {
        transform: rotate(90deg);
      }
      .mark {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: 1.35em;
        opacity: 0;
        transform: scale(0.6);
        transition:
          opacity 0.2s linear,
          transform 0.5s var(--g-spring);
        pointer-events: none;
      }
      .btn.busy,
      .btn.done {
        width: var(--h);
        padding: 0;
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
        animation: pop 0.7s var(--g-out);
      }
      .wave {
        position: absolute;
        left: var(--mx);
        top: var(--my);
        width: 12px;
        height: 12px;
        margin: -6px;
        border-radius: 50%;
        background-color: rgb(255 255 255 / 0.35);
        opacity: 0;
        pointer-events: none;
      }
      .wave.go {
        animation: wave 0.6s var(--g-out);
      }
      @keyframes wave {
        from {
          opacity: 0.7;
          transform: scale(0);
        }
        to {
          opacity: 0;
          transform: scale(16);
        }
      }
      @keyframes pop {
        0% {
          box-shadow: 0 0 0 0 var(--g-a-glow);
        }
        100% {
          box-shadow: 0 0 0 10px transparent;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const [spot, setSpot] = useState({ mx: 50, my: 50 });
    const [wave, setWave] = useState(0);
    const [rest, setRest] = useState(0);
    const field = useFormField({ value: null });

    const isLink = props.link !== undefined;
    const phase: Phase = isLink ? "idle" : props.state;
    const idle = phase === "idle";
    const label = givenText(props.label) ?? "";

    const follow = (event: PointerEvent) => {
      const at = pointerSpot(event);
      if (at === undefined) return;
      setSpot({ mx: at.x, my: at.y });
    };
    const press = (event: MouseEvent) => {
      if (props.disabled) {
        event.preventDefault();
        return;
      }
      if (!idle) return;
      // The folded button is narrower: the root keeps the resting width, so nothing around it
      // moves.
      setRest(Math.ceil((event.currentTarget as HTMLElement).getBoundingClientRect().width));
      setWave((count) => count + 1);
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
    const style = {
      "--mx": `${String(spot.mx)}%`,
      "--my": `${String(spot.my)}%`,
    };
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
        <span class="light" aria-hidden="true" />
        <span class={wave > 0 ? "wave go" : "wave"} key={wave} aria-hidden="true" />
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
            style={style}
            href={props.disabled ? undefined : props.link}
            aria-disabled={props.disabled ? "true" : undefined}
            onPointerMove={follow}
            onClick={press}
          >
            {inside}
          </a>
        ) : (
          <button
            type="button"
            class={classes}
            part={part("button")}
            style={style}
            disabled={props.disabled || field.disabled}
            aria-busy={phase === "busy" ? "true" : undefined}
            onPointerMove={follow}
            onClick={press}
          >
            {inside}
          </button>
        )}
        <span class="fl-sr" role="status">
          {phase === "busy" ? t("working") : phase === "done" ? t("done") : ""}
        </span>
      </span>
    );
  },
});
