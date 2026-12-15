/**
 * Text link (`mm-text-link`): an inline link in the library's underline style.
 *
 * - the text in the heaviest cut over a solid rule of ink; under the pointer or the focus the
 *   link inverts into a block of ink, in one step, and an arrow icon jumps a character;
 * - `newTab` opens the address in a new tab and says so to screen readers (through `texts`);
 * - without `link` the text still shows, as plain text, so nothing vanishes from the page;
 * - an inline element: it sits in a line of text and keeps its baseline.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { css, cx } from "../../../shared/css";
import { Icon, ICON_NAMES, iconStyles } from "../../../shared/icons";
import { givenText } from "../../../shared/text";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const SIDES = ["end", "start"] as const;

export default defineTaggorComponent({
  name: "mm-text-link",
  tag: "mm-text-link",
  title: "Text link",
  description:
    "An inline link in the heaviest cut over a solid rule: it inverts into a block of ink under the pointer and an arrow icon jumps a character.",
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
  cssVars: { ...MM_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    css`
      .mm {
        font-size: inherit;
        line-height: inherit;
      }
      .link {
        display: inline-flex;
        align-items: baseline;
        gap: 0.6ch;
        padding: 0 0.2ch;
        font-weight: 800;
        color: var(--g-ink);
        text-decoration: underline solid var(--g-ink);
        text-decoration-thickness: 1.5px;
        text-underline-offset: 0.22em;
        border-radius: var(--g-r3);
        transition:
          color var(--g-snap),
          background-color var(--g-snap);
      }
      .link.start {
        flex-direction: row-reverse;
      }
      a.link:hover,
      a.link:focus-visible {
        color: var(--g-on-a);
        background-color: var(--g-ink);
        text-decoration-color: transparent;
      }
      .link.plain {
        font-weight: 400;
        text-decoration-style: dotted;
      }
      .link .mm-icon {
        align-self: center;
        width: 0.9em;
        height: 0.9em;
        transition: translate var(--g-snap);
      }
      a.link:hover .slide {
        translate: calc(0.25em * var(--mm-dir)) 0;
      }
      a.link:hover .back {
        translate: calc(-0.25em * var(--mm-dir)) 0;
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
            {props.newTab ? <span class="mm-sr"> {t("newTab")}</span> : null}
          </a>
        )}
      </span>
    );
  },
});
