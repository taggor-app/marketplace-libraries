/**
 * Text link (`cb-text-link`): a link inside a line of text, in the library's underline style.
 *
 * - bold words in the accent over a thick underline that the accent floods from the start on
 *   hover, as the words lift a pixel; a press sinks them back;
 * - an optional icon before or after the words: an arrow or a chevron hops the way it points;
 * - `newTab` opens the address in a new tab and says so to screen readers;
 * - without `link` the words stay plain text in the same look, so nothing on the page breaks.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { Icon, ICON_NAMES, iconStyles } from "../../../shared/icons";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const SIDES = ["end", "start"] as const;

export default defineTaggorComponent({
  name: "cb-text-link",
  tag: "cb-text-link",
  title: "Text link",
  description:
    "A link inside a line of text: bold accent words over a thick underline that the accent floods on hover, with an optional icon that hops the way it points.",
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
  cssVars: { ...CB_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    css`
      .cb {
        display: inline;
        font-size: inherit;
        line-height: inherit;
      }
      .link {
        display: inline-flex;
        align-items: center;
        gap: 0.35em;
        font-family: var(--g-round);
        font-weight: 800;
        color: var(--g-a-text);
        text-decoration: none;
        border-radius: 3px;
        background-image:
          linear-gradient(var(--g-a), var(--g-a)),
          linear-gradient(var(--g-a-hover), var(--g-a-hover));
        background-repeat: no-repeat;
        background-position:
          0 100%,
          0 100%;
        background-size:
          0 3px,
          100% 3px;
        transition:
          background-size 0.35s var(--g-out),
          transform 0.07s ease-out;
      }
      .link:dir(rtl) {
        background-position:
          100% 100%,
          100% 100%;
      }
      .link.start {
        flex-direction: row-reverse;
      }
      a.link:hover {
        transform: translateY(-1px);
        background-size:
          100% 3px,
          100% 3px;
      }
      a.link:active {
        transform: translateY(1px);
      }
      .link .cb-icon {
        font-size: 0.95em;
        transition: transform 0.35s var(--g-pop);
      }
      a.link:hover .cb-icon.slide {
        transform: translateX(calc(3px * var(--cb-dir)));
      }
      a.link:hover .cb-icon.back {
        transform: translateX(calc(-3px * var(--cb-dir)));
      }
      @media (forced-colors: active) {
        .link {
          color: LinkText;
          text-decoration: underline;
        }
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
          <span class={cx("link", side)} part={context.part("link")}>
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
            {props.newTab ? <span class="cb-sr"> {t("newTab")}</span> : null}
          </a>
        )}
      </span>
    );
  },
});
