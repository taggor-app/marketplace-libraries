/**
 * Icon button (`mm-icon-button`): a square button that holds one icon.
 *
 * - three looks from the same tokens: ghost (no box), outline (a ruled box) and raised (a block
 *   of ink); under the pointer the box inverts;
 * - the icon answers the pointer in one step: `close` and `plus` turn a quarter, an arrow or a
 *   chevron jumps the way it points;
 * - `label` is the button's accessible name, always: an icon alone names nothing;
 * - a disabled button stays focusable (`aria-disabled`): the focus does not jump to the page
 *   when a control turns itself off (a "next" button on the last page);
 * - focusing the element focuses the button, so a parent can move the focus to it.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { Icon, ICON_NAMES, iconStyles } from "../../../shared/icons";
import { givenText } from "../../../shared/text";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

const VARIANTS = ["ghost", "outline", "raised"] as const;

export default defineTaggorComponent({
  name: "mm-icon-button",
  tag: "mm-icon-button",
  title: "Icon button",
  description:
    "A square button with one icon: ghost, outline or a block of ink, inverting under the pointer, with a named action.",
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
  cssVars: { ...MM_CSS_VARS },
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
        border-radius: var(--g-r);
        cursor: pointer;
        touch-action: manipulation;
      }
      .btn.xs {
        --s: 28px;
        font-size: 13px;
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
      /* Under the pointer the box inverts: a block of ink with the icon cut out of it. */
      .btn:hover:not([aria-disabled="true"]) {
        color: var(--g-on-a);
        background-color: var(--g-ink);
      }
      .btn:active:not([aria-disabled="true"]) {
        translate: 0 1px;
      }
      .btn.outline {
        border-color: var(--g-ink);
      }
      .btn.raised {
        color: var(--g-on-a);
        background-color: var(--g-ink);
        border-color: var(--g-ink);
      }
      .btn.raised:hover:not([aria-disabled="true"]) {
        color: var(--g-ink);
        background-color: transparent;
      }
      .btn[aria-disabled="true"] {
        color: var(--g-ink3);
        background-color: transparent;
        border-style: dashed;
        border-color: var(--g-ink3);
        cursor: not-allowed;
      }
      .btn .mm-icon {
        transition: transform var(--g-snap);
      }
      .btn.slide-right:hover:not([aria-disabled="true"]) .mm-icon {
        transform: translateX(calc(0.25em * var(--mm-dir)));
      }
      .btn.slide-left:hover:not([aria-disabled="true"]) .mm-icon {
        transform: translateX(calc(-0.25em * var(--mm-dir)));
      }
      .btn.turn:hover:not([aria-disabled="true"]) .mm-icon {
        transform: rotate(90deg);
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
