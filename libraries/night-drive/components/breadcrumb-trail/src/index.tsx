/**
 * Breadcrumb trail (`nd-breadcrumb-trail`): where a page sits in the site, as a row of links.
 *
 * - a `nav` landmark with an ordered list; the last item is the page itself, marked
 *   `aria-current="page"` and not a link;
 * - the items come in one after the other, and a link's underline grows from its start on hover;
 * - a long trail wraps instead of scrolling; the chevrons turn around in right-to-left text.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { Icon, iconStyles } from "../../../shared/icons";
import { useSeen } from "../../../shared/motion";
import { LINK_FIELD } from "../../../shared/picture";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** A step of the trail. */
interface Crumb {
  readonly label: string;
  readonly link?: string | undefined;
}

export default defineTaggorComponent({
  name: "nd-breadcrumb-trail",
  tag: "nd-breadcrumb-trail",
  title: "Breadcrumb trail",
  description:
    "Where a page sits in the site, as a row of links that come in one after the other; the last item is the page itself.",
  props: {
    items: prop.array({
      description:
        "The steps from the home page to this one: the text and where it goes. The last one is the current page and needs no link.",
      items: {
        type: "object",
        fields: {
          label: { type: "string", minLength: 1, maxLength: 80 },
          link: LINK_FIELD,
        },
        required: ["label"],
      },
      minItems: 1,
      maxItems: 8,
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    item: { description: "Each step." },
    link: { description: "Each link." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    iconStyles,
    css`
      .list {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 6px;
        margin: 0;
        padding: 0;
        list-style: none;
        font-size: 14px;
        font-weight: 550;
      }
      .item {
        --nd-rise: 8px;
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        color: var(--g-ink2);
      }
      .item .nd-icon {
        font-size: 13px;
        color: var(--g-ink3);
      }
      .link {
        --nd-line-y: 4px;
        padding: 6px 2px;
        color: inherit;
        border-radius: 4px;
      }
      .link:hover {
        color: var(--g-a-text);
      }
      .link:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 1px;
      }
      .here {
        padding: 6px 2px;
        font-weight: 650;
        color: var(--g-ink);
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);

    const items: readonly Crumb[] = props.items ?? [];
    const last = items.length - 1;

    return (
      <nav class={rootClass(props.theme, seen)} ref={root} aria-label={t("label")}>
        <ol class="list">
          {items.map((item, at) => {
            const link = givenText(item.link);
            return (
              <li
                class="item nd-rise"
                part={part("item")}
                key={at}
                style={{ "--nd-i": String(at) }}
              >
                {at === 0 ? null : <Icon name="chevron-right" />}
                {at === last || link === undefined ? (
                  <span class="here" aria-current={at === last ? "page" : undefined}>
                    {item.label}
                  </span>
                ) : (
                  <a class="nd-grow link" part={part("link")} href={link}>
                    {item.label}
                  </a>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    );
  },
});
