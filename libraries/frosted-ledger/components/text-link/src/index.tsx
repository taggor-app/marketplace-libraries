/**
 * Text link (`fl-text-link`): a link inside a line of text.
 *
 * - cobalt text over a hairline underline that sits low and faint; under the pointer the line
 *   fills in to the full color and a soft glass highlight settles behind the words;
 * - an optional icon before or after the words; an arrow slides a little the way it points;
 * - `newTab` opens the address in a new tab (without access to this page) and says so to screen
 *   readers;
 * - without an address the words show as plain text, and without words the address itself shows.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { Icon, ICON_NAMES, iconStyles } from "../../../shared/icons";
import { givenText } from "../../../shared/text";
import { baseStyles, FL_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const SIDES = ["end", "start"] as const;

export default defineTaggorComponent({
  name: "fl-text-link",
  tag: "fl-text-link",
  title: "Text link",
  description:
    "A link inside a line of text: cobalt words over a hairline that fills in under the pointer, with an optional icon.",
  props: {
    label: prop.string({ maxLength: 120, description: "The link's text." }),
    link: prop.url({ description: "The address the link opens." }),
    newTab: prop.boolean({ description: "Opens the address in a new tab." }),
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
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: { link: { description: "The link." } },
  cssVars: { ...FL_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    css`
      .fl {
        display: inline;
        font: inherit;
        line-height: inherit;
      }
      .link {
        display: inline-flex;
        align-items: baseline;
        gap: 0.3em;
        padding: 0 0.15em;
        margin: 0 -0.15em;
        font-weight: 560;
        color: var(--g-a-text);
        text-decoration: underline;
        text-decoration-color: color-mix(in oklab, var(--g-a-text) 40%, transparent);
        text-decoration-thickness: 1px;
        text-underline-offset: 0.28em;
        border-radius: 4px;
        transition:
          text-decoration-color 0.2s linear,
          background-color 0.2s linear,
          box-shadow 0.2s linear;
      }
      .link.start {
        flex-direction: row-reverse;
      }
      a.link:hover {
        text-decoration-color: var(--g-a-text);
        background-color: var(--g-a-soft);
        box-shadow: var(--g-glare);
      }
      a.link:active {
        background-color: var(--g-a-hover);
      }
      .plain {
        color: inherit;
        text-decoration: none;
      }
      .link .fl-icon {
        align-self: center;
        width: 0.9em;
        height: 0.9em;
        transition: transform 0.3s var(--g-spring);
      }
      a.link:hover .slide {
        transform: translateX(calc(2px * var(--fl-dir)));
      }
      a.link:hover .back {
        transform: translateX(calc(-2px * var(--fl-dir)));
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const link = givenText(props.link);
    const label = givenText(props.label) ?? link ?? "";
    const icon =
      props.icon === "none" ? null : (
        <Icon
          name={props.icon}
          class={cx(
            (props.icon === "arrow-right" || props.icon === "chevron-right") && "slide",
            (props.icon === "arrow-left" || props.icon === "chevron-left") && "back",
          )}
        />
      );
    const inside = (
      <>
        <span>{label}</span>
        {icon}
      </>
    );
    const side = props.iconSide === "start" && "start";

    return (
      <span class={rootClass(props.theme)}>
        {link === undefined ? (
          <span class={cx("link", "plain", side)} part={context.part("link")}>
            {inside}
          </span>
        ) : (
          <a
            class={cx("link", side)}
            part={context.part("link")}
            href={link}
            target={props.newTab ? "_blank" : undefined}
            rel={props.newTab ? "noopener noreferrer" : undefined}
          >
            {inside}
            {props.newTab ? <span class="fl-sr"> {t("newTab")}</span> : null}
          </a>
        )}
      </span>
    );
  },
});
