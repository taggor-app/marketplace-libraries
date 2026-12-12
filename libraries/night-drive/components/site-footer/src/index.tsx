/**
 * Site footer (`nd-site-footer`): the foot of a site, with the brand, a line about it, columns of
 * links and a closing note.
 *
 * - a `footer` with one labelled `nav` per column, so a screen reader can jump between them;
 * - the links come in column by column, and an underline grows under a link on hover;
 * - the columns wrap by the footer's own width (a container query); the links of a column are
 *   given flat, each naming its `group`;
 * - the note takes the year by itself: `{year}` in `note` becomes the current year.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { css } from "../../../shared/css";
import { useSeen } from "../../../shared/motion";
import { LINK_FIELD } from "../../../shared/picture";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import { groupsOf } from "./groups";
import type { FooterLink } from "./groups";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-site-footer",
  tag: "nd-site-footer",
  title: "Site footer",
  description:
    "The foot of a site: brand, a line about it, columns of links that come in one after the other and a closing note with the year.",
  props: {
    brand: prop.string({ maxLength: 40, description: "The site's name." }),
    text: prop.string({ maxLength: 200, description: "A line about the site, under its name." }),
    links: prop.array({
      description:
        "The links: the text, where it goes and group, the heading of the column it belongs to.",
      items: {
        type: "object",
        fields: {
          label: { type: "string", minLength: 1, maxLength: 40 },
          link: LINK_FIELD,
          group: { type: "string", maxLength: 40 },
        },
        required: ["label", "link"],
      },
      maxItems: 40,
    }),
    note: prop.string({
      maxLength: 200,
      description: "The closing line; {year} becomes the current year.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    brand: { description: "The site's name." },
    column: { description: "Each column of links." },
    link: { description: "Each link." },
    note: { description: "The closing line." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    css`
      .root {
        container-type: inline-size;
      }
      .top {
        display: flex;
        flex-wrap: wrap;
        gap: 28px 48px;
        padding-block: 28px;
        border-top: 1px solid var(--g-line);
      }
      .about {
        flex: 1 1 220px;
        display: grid;
        align-content: start;
        gap: 8px;
        max-width: 340px;
      }
      .brand {
        margin: 0;
        font-size: 18px;
        font-weight: 700;
        letter-spacing: -0.02em;
      }
      .text {
        margin: 0;
        font-size: 14px;
        line-height: 1.55;
        color: var(--g-ink2);
        text-wrap: pretty;
      }
      .cols {
        flex: 999 1 auto;
        display: flex;
        flex-wrap: wrap;
        gap: 28px 48px;
      }
      .col {
        display: grid;
        align-content: start;
        gap: 10px;
        min-width: 120px;
      }
      .cap {
        margin: 0;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--g-ink3);
      }
      .col ul {
        display: grid;
        gap: 2px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .link {
        --nd-line: var(--g-a);
        display: inline-block;
        padding: 5px 0;
        font-size: 15px;
        color: var(--g-ink2);
        border-radius: 3px;
      }
      .link:hover {
        color: var(--g-ink);
      }
      .link:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 2px;
      }
      .note {
        margin: 0;
        padding-block: 16px;
        font-size: 13px;
        color: var(--g-ink3);
        border-top: 1px solid var(--g-line);
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);

    const links: readonly FooterLink[] = props.links ?? [];
    const brand = givenText(props.brand);
    const text = givenText(props.text);
    const year = String(new Date().getFullYear());
    const note = givenText(props.note)?.replaceAll("{year}", year);
    const groups = groupsOf(links);

    return (
      <footer class={rootClass(props.theme, seen, "root")} ref={root}>
        <div class="top">
          {brand === undefined && text === undefined ? null : (
            <div class="about nd-rise">
              {brand === undefined ? null : (
                <p class="brand" part={part("brand")}>
                  {brand}
                </p>
              )}
              {text === undefined ? null : <p class="text">{text}</p>}
            </div>
          )}
          {groups.length === 0 ? null : (
            <div class="cols">
              {groups.map((group, at) => (
                <nav
                  class="col nd-rise"
                  part={part("column")}
                  key={group.heading}
                  style={{ "--nd-i": String(at + 1) }}
                  aria-label={group.heading === "" ? t("label") : group.heading}
                >
                  {group.heading === "" ? null : (
                    <p class="cap" aria-hidden="true">
                      {group.heading}
                    </p>
                  )}
                  <ul>
                    {group.links.map((item) => (
                      <li key={item.label}>
                        <a class="nd-grow link" part={part("link")} href={item.link}>
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          )}
        </div>
        {note === undefined ? null : (
          <p class="note" part={part("note")}>
            {note}
          </p>
        )}
      </footer>
    );
  },
});
