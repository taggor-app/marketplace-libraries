/**
 * Data table (`nd-data-table`): rows and columns of the page's data, sortable by column.
 *
 * - a real `<table>` with its heading as the caption, column headings (`scope="col"`) and `aria-sort` on the
 *   sorted one; the first cell of a row is its heading;
 * - a press on a sortable heading sorts ascending, then descending, then back to the page's
 *   order; numbers sort as numbers whatever is written around them, and the change is announced;
 * - the rows rise one after the other and light up under the pointer; a column with `align: end`
 *   lines its figures up;
 * - a table wider than its place scrolls sideways inside a region that takes the keyboard focus;
 *   the heading row stays in view while a tall table scrolls.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { Icon, iconStyles } from "../../../shared/icons";
import { useSeen } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { nextSort, sortedRows } from "./sort";
import type { Sort } from "./sort";

/** A column of the table. */
interface Column {
  readonly label: string;
  readonly align?: "start" | "end" | undefined;
  readonly sortable?: boolean | undefined;
}

export default defineTaggorComponent({
  name: "nd-data-table",
  tag: "nd-data-table",
  title: "Data table",
  description:
    "Rows and columns of the page's data: headings that sort on a press, figures that line up, rows that rise in turn and a region that scrolls sideways.",
  props: {
    columns: prop.array({
      description:
        "The columns: the heading, align (end lines figures up) and sortable (a press on the heading sorts).",
      items: {
        type: "object",
        fields: {
          label: { type: "string", minLength: 1, maxLength: 60 },
          align: { type: "enum", values: ["start", "end"] },
          sortable: { type: "boolean" },
        },
        required: ["label"],
      },
      minItems: 1,
      maxItems: 12,
    }),
    rows: prop.array({
      description: "The rows: each is the list of its cells' texts, in the order of the columns.",
      items: {
        type: "array",
        items: { type: "string", maxLength: 300 },
        maxItems: 12,
      },
      maxItems: 500,
    }),
    heading: prop.string({
      maxLength: 160,
      description: "What the table shows: its caption and accessible name.",
    }),
    hideHeading: prop.boolean({ description: "Keeps the heading for screen readers only." }),
    height: prop.number({
      integer: true,
      min: 120,
      max: 2000,
      description:
        "The most the table grows, in pixels; past it the rows scroll under the headings.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    sort: {
      description:
        "The visitor sorted the table: the column (from 0) and the direction; direction none means the page's order again.",
      detail: {
        type: "object",
        fields: {
          column: { type: "number", integer: true, min: 0, max: 11 },
          direction: { type: "enum", values: ["ascending", "descending", "none"] },
        },
        required: ["column", "direction"],
      },
    },
  },
  parts: {
    table: { description: "The table." },
    head: { description: "Each column heading." },
    row: { description: "Each row." },
    cell: { description: "Each cell." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    iconStyles,
    css`
      .wrap {
        max-height: var(--max, none);
        overflow: auto;
        overscroll-behavior-x: contain;
        border-radius: var(--g-r2);
        background-color: var(--g-fill);
        /* A border, not an inset shadow: the header and the rows paint over a shadow of the box. */
        border: 1px solid var(--g-line);
      }
      .wrap:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 2px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 15px;
        font-variant-numeric: tabular-nums;
      }
      caption {
        padding: 14px 16px 10px;
        font-size: 15px;
        font-weight: 650;
        text-align: start;
      }
      th,
      td {
        padding: 12px 16px;
        text-align: start;
        white-space: nowrap;
      }
      .end {
        text-align: end;
      }
      thead th {
        position: sticky;
        top: 0;
        z-index: 1;
        padding-block: 10px;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--g-ink2);
        background-color: light-dark(#f1efea, #24211d);
        box-shadow: inset 0 -1px 0 var(--g-line);
      }
      .sort {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin: -6px -8px;
        padding: 6px 8px;
        font: inherit;
        letter-spacing: inherit;
        text-transform: inherit;
        color: inherit;
        background-color: transparent;
        border: 0;
        border-radius: 6px;
        cursor: pointer;
        transition: color 0.2s linear;
      }
      .end .sort {
        flex-direction: row-reverse;
      }
      .sort:hover,
      th[aria-sort="ascending"] .sort,
      th[aria-sort="descending"] .sort {
        color: var(--g-a-text);
      }
      .sort:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 1px;
      }
      .sort .nd-icon {
        font-size: 13px;
        opacity: 0.35;
        transition:
          opacity 0.2s linear,
          transform 0.5s var(--g-spring);
      }
      th[aria-sort="ascending"] .nd-icon {
        opacity: 1;
        transform: rotate(180deg);
      }
      th[aria-sort="descending"] .nd-icon {
        opacity: 1;
      }
      tbody tr {
        transition:
          background-color 0.2s linear,
          opacity 0.5s var(--g-out),
          transform 0.7s var(--g-spring);
        transition-delay: 0s, calc(min(var(--i), 12) * 40ms), calc(min(var(--i), 12) * 40ms);
      }
      .nd-wait tbody tr {
        opacity: 0;
        transform: translateY(10px);
      }
      tbody tr + tr {
        box-shadow: inset 0 1px 0 var(--g-line);
      }
      tbody tr:hover {
        background-color: var(--g-a-soft);
      }
      tbody th {
        font-weight: 620;
      }
      td {
        color: var(--g-ink2);
      }
      .none {
        padding: 28px 16px;
        text-align: center;
        color: var(--g-ink3);
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const [sort, setSort] = useState<Sort | undefined>(undefined);

    const columns: readonly Column[] =
      props.columns ?? (props.rows?.[0] ?? []).map((_, at) => ({ label: String(at + 1) }));
    const given: readonly (readonly string[])[] = props.rows ?? [];
    const rows = sortedRows(given, sort, locale);
    const caption = givenText(props.heading);
    const sortedBy = sort === undefined ? undefined : columns[sort.column];

    // Nothing to show until the page gives its content.
    if (columns.length === 0) return <div class={rootClass(props.theme, seen)} ref={root} />;
    return (
      <div class={rootClass(props.theme, seen)} ref={root}>
        <div
          class="wrap"
          role="region"
          aria-label={caption}
          tabIndex={0}
          style={props.height === undefined ? undefined : { "--max": `${String(props.height)}px` }}
        >
          <table part={part("table")}>
            {caption === undefined ? null : (
              <caption class={cx(props.hideHeading && "nd-sr")}>{caption}</caption>
            )}
            <thead>
              <tr>
                {columns.map((column, at) => (
                  <th
                    key={at}
                    class={cx(column.align === "end" && "end")}
                    part={part("head")}
                    scope="col"
                    aria-sort={sort?.column === at ? sort.direction : undefined}
                  >
                    {column.sortable === true ? (
                      <button
                        type="button"
                        class="sort"
                        aria-label={t("sort", { column: column.label })}
                        onClick={() => {
                          const next = nextSort(sort, at);
                          setSort(next);
                          emit("sort", { column: at, direction: next?.direction ?? "none" });
                        }}
                      >
                        {column.label}
                        <Icon name="chevron-down" />
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td class="none" colSpan={Math.max(1, columns.length)}>
                    {t("empty")}
                  </td>
                </tr>
              ) : (
                rows.map((row, at) => (
                  <tr key={row.join("\u001f")} part={part("row")} style={{ "--i": String(at) }}>
                    {columns.map((column, cell) =>
                      cell === 0 ? (
                        <th key={cell} scope="row" part={part("cell")}>
                          {row[cell] ?? ""}
                        </th>
                      ) : (
                        <td
                          key={cell}
                          class={cx(column.align === "end" && "end")}
                          part={part("cell")}
                        >
                          {row[cell] ?? ""}
                        </td>
                      ),
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <span class="nd-sr" role="status">
          {sort === undefined || sortedBy === undefined
            ? ""
            : t("sorted", { column: sortedBy.label, direction: t(sort.direction) })}
        </span>
      </div>
    );
  },
});
