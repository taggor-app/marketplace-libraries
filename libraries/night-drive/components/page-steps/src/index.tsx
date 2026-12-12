/**
 * Page steps (`nd-page-steps`): the pagination of a list.
 *
 * - a `nav` landmark with the previous and next controls and the page numbers; the first and the
 *   last page always show, the pages left out become a gap, and the current page is marked
 *   `aria-current="page"`;
 * - the page chosen lands with a spring, and the change is announced ("Page 3 of 12");
 * - with `link` (`/blog?page={page}`) every page is a real link, so the pagination works without
 *   scripts and search engines follow it; without it the page listens to `change`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import type { ComponentChildren } from "preact";
import { useRef } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { Icon, iconStyles } from "../../../shared/icons";
import { useSeen } from "../../../shared/motion";
import { clamp } from "../../../shared/numbers";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { pageLink, slotsOf } from "./pages";

export default defineTaggorComponent({
  name: "nd-page-steps",
  tag: "nd-page-steps",
  title: "Page steps",
  description:
    "The pagination of a list: previous, next and the page numbers, with gaps for the pages left out and an accent that marks the current one.",
  props: {
    total: prop.number({
      integer: true,
      min: 1,
      max: 100000,
      default: 1,
      description: "How many pages there are.",
    }),
    page: prop.number({
      integer: true,
      min: 1,
      max: 100000,
      default: 1,
      description: "The current page, from 1; the visitor moves from there.",
    }),
    around: prop.number({
      integer: true,
      min: 0,
      max: 3,
      default: 1,
      description: "How many pages show on each side of the current one.",
    }),
    link: prop.string({
      maxLength: 300,
      description:
        "An address with {page} where the number goes, like /blog?page={page}: makes every page but the current one a link. Without {page} it is ignored and the pages stay buttons.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor chose another page.",
      detail: {
        type: "object",
        fields: { page: { type: "number", integer: true, min: 1, max: 100000 } },
        required: ["page"],
      },
    },
  },
  parts: {
    page: { description: "Each page number." },
    arrow: { description: "The previous and next controls." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    iconStyles,
    css`
      .root {
        container-type: inline-size;
      }
      .list {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 4px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .cell {
        display: grid;
        place-items: center;
        min-width: 42px;
        height: 42px;
        padding: 0 8px;
        font: inherit;
        font-size: 15px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--g-ink2);
        text-decoration: none;
        background-color: transparent;
        border: 0;
        border-radius: 999px;
        cursor: pointer;
        transition:
          color 0.2s linear,
          background-color 0.2s linear,
          box-shadow 0.3s linear,
          transform 0.5s var(--g-spring);
      }
      .cell:hover:not(.now, .off) {
        color: var(--g-ink);
        background-color: var(--g-fill2);
      }
      .cell:active:not(.off) {
        transform: scale(0.92);
      }
      .cell:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 2px;
      }
      .cell.now {
        color: var(--g-on-a);
        background-color: var(--g-a);
        box-shadow:
          var(--g-glare),
          0 8px 18px -8px var(--g-a-glow);
        cursor: default;
        animation: land 0.5s var(--g-spring);
      }
      .cell.arrow {
        font-size: 16px;
        color: var(--g-ink);
        box-shadow: inset 0 0 0 1px var(--g-line);
      }
      .cell.off {
        color: var(--g-ink3);
        cursor: not-allowed;
      }
      .gap {
        display: grid;
        place-items: center;
        min-width: 28px;
        height: 42px;
        color: var(--g-ink3);
        letter-spacing: 0.1em;
      }
      @keyframes land {
        from {
          transform: scale(0.7);
        }
      }
      @container (max-width: 380px) {
        .cell {
          min-width: 36px;
          height: 36px;
          font-size: 14px;
        }
        .gap {
          min-width: 18px;
          height: 36px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);
    // The page owns where the row starts: a new `page` moves it.
    const [asked, setPage] = useOwnedState(props.page);
    const total = props.total;
    const page = clamp(asked, 1, total);
    const pattern = givenText(props.link);

    const go = (to: number, event: Event) => {
      if (to < 1 || to > total || to === page) {
        event.preventDefault();
        return;
      }
      setPage(to);
      emit("change", { page: to });
    };
    /** A control that goes to a page: a link when the page gave a pattern, else a button. */
    const control = (
      to: number,
      extra: "arrow" | undefined,
      content: ComponentChildren,
      name: string,
    ) => {
      const off = to < 1 || to > total;
      const now = to === page;
      const shared = {
        class: cx("cell", extra, now && "now", off && "off"),
        part: part(extra === "arrow" ? "arrow" : "page"),
        "aria-label": name,
        "aria-current": now ? ("page" as const) : undefined,
        onClick: (event: Event) => {
          go(to, event);
        },
      };
      const link = off || now ? undefined : pageLink(pattern, to);
      return link === undefined ? (
        <button type="button" {...shared} disabled={off}>
          {content}
        </button>
      ) : (
        <a href={link} {...shared}>
          {content}
        </a>
      );
    };

    return (
      <nav class={rootClass(props.theme, seen, "root")} ref={root} aria-label={t("label")}>
        <ul class="list nd-rise">
          <li>{control(page - 1, "arrow", <Icon name="chevron-left" />, t("previous"))}</li>
          {slotsOf(total, page, props.around).map((slot, at) =>
            slot === "gap" ? (
              <li class="gap" key={`gap-${String(at)}`} aria-hidden="true">
                …
              </li>
            ) : (
              <li key={slot}>{control(slot, undefined, String(slot), t("page", { n: slot }))}</li>
            ),
          )}
          <li>{control(page + 1, "arrow", <Icon name="chevron-right" />, t("next"))}</li>
        </ul>
        <span class="nd-sr" role="status">
          {t("status", { n: page, total })}
        </span>
      </nav>
    );
  },
});
