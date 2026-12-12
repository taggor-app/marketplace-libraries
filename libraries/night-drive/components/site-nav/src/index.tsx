/**
 * Site nav (`nd-site-nav`): the bar at the top of a site, with the brand, the main links and one
 * call to action.
 *
 * - a `nav` landmark; the link of the current page is marked `aria-current="page"` and carries
 *   the accent, and an underline grows under a link on hover;
 * - when the bar gets narrow the links fold into a panel under it, opened by a menu button that
 *   says whether it is open (`aria-expanded`); Escape closes it;
 * - the brand is a text, a picture (`logo`) or anything in the `brand` slot;
 * - the bar sizes itself by its own width (a container query), so it also works in a sidebar or
 *   a narrow column. Making it stick to the top of the window is the page's choice
 *   (`position: sticky` on the element);
 * - built from other Night Drive components: `nd-button` (the call to action).
 */
import { defineTaggorComponent, prop, useSlot } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { Icon, iconStyles } from "../../../shared/icons";
import { useSeen } from "../../../shared/motion";
import { EXPORT_PARTS } from "../../../shared/parts";
import { ALT_PROP, LINK_FIELD } from "../../../shared/picture";
import { foldStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** A link of the bar. */
interface NavLink {
  readonly label: string;
  readonly link: string;
  readonly current?: boolean | undefined;
}

export default defineTaggorComponent({
  name: "nd-site-nav",
  tag: "nd-site-nav",
  title: "Site nav",
  description:
    "The bar at the top of a site: brand, main links and one call to action; on a narrow bar the links fold into a panel behind a menu button.",
  props: {
    brand: prop.string({ maxLength: 40, description: "The site's name, at the start of the bar." }),
    logo: prop.url({
      description: "Address of the logo picture, shown before (or without) the name.",
    }),
    alt: ALT_PROP,
    home: prop.url({ description: "Where the brand goes; the site's root by default." }),
    links: prop.array({
      description:
        "The main links: the text and where it goes; current marks the link of the page shown.",
      items: {
        type: "object",
        fields: {
          label: { type: "string", minLength: 1, maxLength: 40 },
          link: LINK_FIELD,
          current: { type: "boolean" },
        },
        required: ["label", "link"],
      },
      maxItems: 8,
    }),
    action: prop.string({
      maxLength: 40,
      description: "The text of the call-to-action button; without it there is no button.",
    }),
    actionLink: prop.url({ description: "Where the call to action goes." }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    action: {
      description: "The visitor pressed the call to action.",
      detail: { type: "object", fields: { pressed: { type: "boolean" } }, required: ["pressed"] },
    },
  },
  slots: {
    brand: { description: "The brand, in place of the name and the logo: any mark of the site." },
  },
  parts: {
    bar: { description: "The bar." },
    brand: { description: "The brand." },
    link: { description: "Each link." },
    action: { description: "The call to action." },
    menu: { description: "The menu button of the narrow bar." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    iconStyles,
    foldStyles,
    css`
      .root {
        container-type: inline-size;
      }
      .bar {
        display: flex;
        align-items: center;
        gap: 20px;
        min-height: 64px;
        padding: 10px 16px;
        border-radius: var(--g-r);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        backdrop-filter: blur(14px) saturate(1.4);
      }
      .brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        margin-inline-end: auto;
        padding: 4px 6px;
        font-size: 17px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--g-ink);
        text-decoration: none;
        border-radius: 8px;
      }
      .brand img {
        display: block;
        width: auto;
        height: 28px;
      }
      .brand:focus-visible,
      .link:focus-visible,
      .menu:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 2px;
      }
      .links {
        display: flex;
        align-items: center;
        gap: 4px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .link {
        position: relative;
        display: block;
        padding: 9px 12px;
        font-size: 15px;
        font-weight: 550;
        color: var(--g-ink2);
        text-decoration: none;
        border-radius: 999px;
        transition: color 0.2s linear;
      }
      .link::after {
        content: "";
        position: absolute;
        inset-inline: 12px;
        bottom: 4px;
        height: 2px;
        border-radius: 2px;
        background-color: var(--g-a);
        transform: scaleX(0);
        transform-origin: 0 50%;
        transition: transform 0.45s var(--g-out);
      }
      .link:dir(rtl)::after {
        transform-origin: 100% 50%;
      }
      .link:hover {
        color: var(--g-ink);
      }
      .link:hover::after,
      .link[aria-current="page"]::after {
        transform: scaleX(1);
      }
      .link[aria-current="page"] {
        font-weight: 650;
        color: var(--g-a-text);
      }
      .menu {
        display: none;
        place-items: center;
        width: 44px;
        height: 44px;
        padding: 0;
        font-size: 20px;
        color: var(--g-ink);
        background-color: transparent;
        border: 0;
        border-radius: 50%;
        cursor: pointer;
        transition:
          background-color 0.2s linear,
          transform 0.5s var(--g-spring);
      }
      .menu:hover {
        background-color: var(--g-fill2);
      }
      .menu:active {
        transform: scale(0.92);
      }
      .panel {
        display: none;
      }
      .panel ul {
        display: grid;
        gap: 2px;
        margin: 8px 0 0;
        padding: 8px;
        list-style: none;
        border-radius: var(--g-r);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
      }
      .panel .link {
        padding: 12px 14px;
        font-size: 16px;
        border-radius: var(--g-r3);
      }
      .panel .link::after {
        content: none;
      }
      .panel .link:hover,
      .panel .link[aria-current="page"] {
        background-color: var(--g-a-soft);
      }
      .panel nd-button {
        display: block;
        margin: 6px;
      }
      @container (max-width: 680px) {
        .bar .links,
        .bar nd-button {
          display: none;
        }
        .menu {
          display: grid;
        }
        .panel {
          display: grid;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    const [open, setOpen] = useState(false);
    const marked = useSlot("brand").hasContent;

    const links: readonly NavLink[] = props.links ?? [];
    const brand = givenText(props.brand);
    const logo = givenText(props.logo);
    const action = givenText(props.action);

    const list = (inPanel: boolean) =>
      links.map((item) => (
        <li key={item.label}>
          <a
            class="link"
            part={part("link")}
            href={item.link}
            aria-current={item.current === true ? "page" : undefined}
            // The links of a shut panel are out of the tab order.
            tabIndex={inPanel && !open ? -1 : undefined}
            onClick={() => {
              setOpen(false);
            }}
          >
            {item.label}
          </a>
        </li>
      ));
    const button = (inPanel: boolean) =>
      action === undefined ? null : (
        <nd-button
          exportparts={EXPORT_PARTS["nd-button"]}
          part={part("action")}
          size={inPanel ? "md" : "sm"}
          label={action}
          icon="arrow-right"
          link={props.actionLink}
          locale={locale}
          {...on("nd-button:press", () => {
            emit("action", { pressed: true });
          })}
        >
          {action}
        </nd-button>
      );

    return (
      <nav
        class={rootClass(props.theme, seen, "root")}
        ref={root}
        aria-label={t("label")}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          setOpen(false);
          root.current?.querySelector<HTMLElement>(".menu")?.focus();
        }}
      >
        <div class="bar nd-rise" part={part("bar")}>
          <a class="brand" part={part("brand")} href={givenText(props.home) ?? "/"}>
            {marked ? (
              <slot name="brand" />
            ) : (
              <>
                {logo === undefined ? null : (
                  <img src={logo} alt={brand === undefined ? (givenText(props.alt) ?? "") : ""} />
                )}
                {brand}
              </>
            )}
          </a>
          {links.length === 0 ? null : <ul class="links">{list(false)}</ul>}
          {button(false)}
          {links.length === 0 && action === undefined ? null : (
            <button
              type="button"
              class="menu"
              part={part("menu")}
              aria-label={t("menu")}
              aria-expanded={open ? "true" : "false"}
              aria-controls="panel"
              onClick={() => {
                setOpen(!open);
              }}
            >
              <Icon name={open ? "close" : "menu"} />
            </button>
          )}
        </div>
        <div class={cx("panel", "nd-fold", !open && "shut")} id="panel">
          <div>
            <ul>
              {list(true)}
              {action === undefined ? null : <li>{button(true)}</li>}
            </ul>
          </div>
        </div>
      </nav>
    );
  },
});
