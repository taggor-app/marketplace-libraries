/**
 * Icon button (`fl-icon-button`): a small square pane that holds one icon.
 *
 * - three looks from the same tokens: ghost (no surface until the pointer is on it), outline
 *   (clear glass with the control's edge) and raised (a pane of frosted glass that sinks into the
 *   glass when pressed);
 * - the icon answers the pointer: it shrinks on a press, `close` and `plus` turn on hover and
 *   an arrow or a chevron leans the way it points;
 * - `label` is the button's accessible name, always: an icon alone names nothing;
 * - a disabled button stays focusable (`aria-disabled`): the focus does not jump to the page
 *   when a control turns itself off (a "next" button on the last item);
 * - focusing the element focuses the button, so the page can move the focus to it.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { Icon, ICON_NAMES, iconStyles } from "../../../shared/icons";
import { givenText } from "../../../shared/text";
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { CONTROL_PX, sizeProp } from "../../../shared/sizes";

const VARIANTS = ["ghost", "outline", "raised"] as const;

export default defineTaggorComponent({
  name: "fl-icon-button",
  tag: "fl-icon-button",
  title: "Icon button",
  description:
    "A square glass button with one icon: ghost, outline or raised, that sinks when pressed, with a named action.",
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
  cssVars: { ...FL_CSS_VARS },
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
        color: var(--g-ink2);
        background-color: transparent;
        border: 0;
        border-radius: var(--g-r2);
        outline: 1px solid transparent;
        outline-offset: -1px;
        cursor: pointer;
        touch-action: manipulation;
        transition:
          transform 0.4s var(--g-spring),
          color 0.2s linear,
          background-color 0.2s linear,
          box-shadow 0.2s linear,
          opacity 0.2s linear;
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
      .btn:hover {
        color: var(--g-a-text);
        background-color: var(--g-a-soft);
      }
      .btn:active {
        transform: scale(0.94);
        transition-duration: 0.1s;
      }
      .btn.slide-right:hover:not([aria-disabled="true"]) .fl-icon {
        transform: translateX(calc(2px * var(--fl-dir)));
      }
      .btn.slide-left:hover:not([aria-disabled="true"]) .fl-icon {
        transform: translateX(calc(-2px * var(--fl-dir)));
      }
      .btn.outline {
        color: var(--g-ink);
        box-shadow: inset 0 0 0 1px var(--g-edge);
      }
      .btn.outline:hover {
        background-color: var(--g-pane);
        box-shadow:
          inset 0 0 0 1px var(--g-a),
          var(--g-glare);
      }
      .btn.raised {
        color: var(--g-ink);
        background-color: var(--g-pane-hi);
        -webkit-backdrop-filter: var(--g-frost);
        backdrop-filter: var(--g-frost);
        box-shadow: var(--g-pane-shadow);
      }
      .btn.raised:hover {
        color: var(--g-a-text);
        background-color: var(--g-pane-hi);
      }
      .btn.outline:active:not([aria-disabled="true"]),
      .btn.raised:active:not([aria-disabled="true"]) {
        box-shadow: var(--g-press);
      }
      .btn[aria-disabled="true"] {
        color: var(--g-ink3);
        background-color: var(--g-well);
        box-shadow: inset 0 0 0 1px var(--g-line);
        cursor: not-allowed;
        transform: none;
      }
      .btn .fl-icon {
        transition: transform 0.45s var(--g-spring);
      }
      .btn.turn:hover:not([aria-disabled="true"]) .fl-icon {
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
