/**
 * Icon button (`cb-icon-button`): a round arcade key that holds one icon.
 *
 * - three looks from the same tokens: ghost (no cap until hovered), outline (a white key) and
 *   raised (a key in the accent), the last two on a hard edge that a press travels through;
 * - the icon answers the pointer: `close` and `plus` turn on hover, an arrow or a chevron hops
 *   the way it points, any other icon wiggles;
 * - `label` is the button's accessible name, always: an icon alone names nothing;
 * - a disabled button stays focusable (`aria-disabled`): the focus does not jump to the page
 *   when a control turns itself off, as a "next" button does at the end of a list;
 * - focusing the element focuses the button, so a parent can move the focus to it.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { Icon, ICON_NAMES, iconStyles } from "../../../shared/icons";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

const VARIANTS = ["ghost", "outline", "raised"] as const;

export default defineTaggorComponent({
  name: "cb-icon-button",
  tag: "cb-icon-button",
  title: "Icon button",
  description:
    "A round arcade key with one icon: ghost, outline or raised, pressed down onto its edge, with a named action.",
  props: {
    icon: prop.enum({ values: [...ICON_NAMES], default: "plus", description: "The icon." }),
    label: prop.string({
      maxLength: 80,
      description: "What the button does, read by screen readers and shown as a tooltip.",
    }),
    variant: prop.enum({
      values: [...VARIANTS],
      default: "ghost",
      description: "Ghost (no surface), outline or raised.",
    }),
    size: sizeProp(CONTROL_PX, "square"),
    link: prop.url({ description: "Makes the button a link to this address." }),
    disabled: prop.boolean({
      description: "The button cannot be pressed; it stays focusable and is announced as disabled.",
    }),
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
  delegatesFocus: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    css`
      .root {
        display: grid;
      }
      .btn {
        --s: 46px;
        display: grid;
        place-items: center;
        width: var(--s);
        height: var(--s);
        padding: 0;
        font-size: 18px;
        color: var(--g-ink);
        background-color: transparent;
        border: var(--g-bw) solid transparent;
        border-radius: var(--g-pill);
        cursor: pointer;
        touch-action: manipulation;
        transition:
          transform 0.07s ease-out,
          color 0.15s linear,
          background-color 0.15s linear,
          box-shadow 0.07s ease-out;
      }
      .btn.xs {
        --s: 28px;
        font-size: 13px;
        border-width: 2px;
      }
      .btn.sm {
        --s: 36px;
        font-size: 15px;
      }
      .btn.lg {
        --s: 56px;
        font-size: 21px;
      }
      .btn.xl {
        --s: 66px;
        font-size: 24px;
      }
      .btn:hover {
        background-color: var(--g-fill2);
      }
      .btn:active {
        transform: scale(0.9);
      }
      /* The keys: a cap on an edge, pressed down onto it. */
      .btn.outline,
      .btn.raised {
        margin-bottom: var(--g-depth);
        border-color: var(--g-edge);
        box-shadow:
          0 var(--g-depth) 0 var(--g-edge),
          inset 0 -4px 0 var(--g-well);
        background-color: var(--g-cap);
      }
      .btn.raised {
        color: var(--g-on-a);
        background-color: var(--g-a);
        box-shadow:
          0 var(--g-depth) 0 var(--g-edge),
          inset 0 -4px 0 var(--g-a-edge),
          var(--g-glare);
      }
      .btn.outline:hover,
      .btn.raised:hover {
        transform: translateY(-1px);
      }
      .btn.outline:hover {
        background-color: var(--g-cap);
      }
      .btn.raised:hover {
        background-color: var(--g-a);
      }
      .btn.outline:active,
      .btn.raised:active {
        transform: translateY(var(--g-depth));
        box-shadow: 0 0 0 var(--g-edge);
      }
      .btn[aria-disabled="true"] {
        color: var(--g-ink3);
        cursor: not-allowed;
        transform: none;
      }
      .btn.outline[aria-disabled="true"],
      .btn.raised[aria-disabled="true"] {
        color: var(--g-ink3);
        background-color: var(--g-well);
        border-color: var(--g-line);
        box-shadow: none;
        transform: translateY(var(--g-depth));
      }
      .btn .cb-icon {
        transition: transform 0.35s var(--g-pop);
      }
      .btn.turn:hover:not([aria-disabled="true"]) .cb-icon {
        transform: rotate(90deg);
      }
      .btn.slide-right:hover:not([aria-disabled="true"]) .cb-icon {
        transform: translateX(calc(3px * var(--cb-dir)));
      }
      .btn.slide-left:hover:not([aria-disabled="true"]) .cb-icon {
        transform: translateX(calc(-3px * var(--cb-dir)));
      }
      .btn.wiggle:hover:not([aria-disabled="true"]) .cb-icon {
        transform: rotate(-14deg) scale(1.1);
      }
    `,
  ],
  render: (props, context) => {
    const label = givenText(props.label) ?? "";
    const shared = {
      class: cx(
        "btn",
        props.variant !== "ghost" && props.variant,
        props.size !== "md" && props.size,
        (props.icon === "close" || props.icon === "plus") && "turn",
        (props.icon === "chevron-right" || props.icon === "arrow-right") && "slide-right",
        (props.icon === "chevron-left" || props.icon === "arrow-left") && "slide-left",
        !/^(close|plus|chevron-right|arrow-right|chevron-left|arrow-left)$/.test(props.icon) &&
          "wiggle",
      ),
      part: context.part("button"),
      "aria-label": label,
      title: label,
      "aria-disabled": props.disabled ? ("true" as const) : undefined,
      onClick: () => {
        if (!props.disabled) context.emit("press", {});
      },
    };
    return (
      <span class={rootClass(props.theme, "root")}>
        {props.link === undefined ? (
          <button type="button" {...shared}>
            <Icon name={props.icon} />
          </button>
        ) : (
          <a href={props.disabled ? undefined : props.link} {...shared}>
            <Icon name={props.icon} />
          </a>
        )}
      </span>
    );
  },
});
