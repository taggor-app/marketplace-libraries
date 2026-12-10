/**
 * Accordion list (`nd-accordion-list`): rows of questions that open to show their answers.
 *
 * - `single` mode (opening a row closes the other) and `multiple` mode;
 * - arrow keys, Home and End move the focus between the rows;
 * - rows come in one after the other on first sight;
 * - two ways to give the rows, alone or together: `items` (a heading and a plain text each, for a
 *   page set up by props), and `nd-disclosure-row` elements written inside the list, whose
 *   answers may hold any content (links, lists, pictures). The rows of `items` come first, the
 *   written ones after them, and one open state and one keyboard run across all of them. Written
 *   rows stay in the page, so they take the site's styles and read without scripts;
 * - built from other Night Drive components: one `nd-disclosure-row` per row, which holds the
 *   whole disclosure pattern (button, `aria-expanded`, labelled region).
 */
import { defineTaggorComponent, prop, useLocale } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css } from "../../../shared/css";
import { on } from "../../../shared/events";
import { rovingIndex } from "../../../shared/keys";
import { useOwnedState } from "../../../shared/state";
import { levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { initialOpen, MODES, toggled } from "./disclosure";

/** The rows the page wrote inside the list, in order. */
const writtenRows = (slot: HTMLSlotElement | null): HTMLElement[] =>
  (slot?.assignedElements() ?? []).filter(
    (element): element is HTMLElement => element.localName === "nd-disclosure-row",
  );

/** The id of a written row: its `id` attribute, or its place from 1. */
const idOf = (row: HTMLElement, at: number): string => row.id || `row-${String(at + 1)}`;

export default defineTaggorComponent({
  name: "nd-accordion-list",
  tag: "nd-accordion-list",
  title: "Accordion list",
  description:
    "Rows of questions that open with a spring to show their answers, one at a time or several at once.",
  props: {
    items: prop.array({
      description:
        "The rows, in the site's language: a heading and the plain text it discloses. For answers with links, lists or pictures, write nd-disclosure-row elements inside the list too; they come after these.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          heading: { type: "string", minLength: 1, maxLength: 120 },
          text: { type: "string", maxLength: 600 },
        },
        required: ["id", "heading"],
      },
      minItems: 1,
      maxItems: 12,
    }),
    mode: prop.enum({
      values: [...MODES],
      default: "single",
      description: "single keeps one row open at a time; multiple lets several stay open.",
    }),
    open: prop.array({
      description:
        "Ids of the rows open at the start (a written row's id is its id attribute); the first row when left out.",
      items: { type: "string", minLength: 1, maxLength: 40 },
      maxItems: 12,
    }),
    level: levelProp(3),
    theme: THEME_PROP,
  },
  events: {
    toggle: {
      description: "The visitor opened or closed a row.",
      detail: {
        type: "object",
        fields: { id: { type: "string", maxLength: 40 }, open: { type: "boolean" } },
        required: ["id", "open"],
      },
    },
  },
  slots: {
    default: {
      description:
        "nd-disclosure-row elements, one per row, with any content inside each; they come after the rows of items.",
    },
  },
  parts: { row: { description: "Each row." } },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en: {}, "pt-BR": {} } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        display: grid;
        gap: 8px;
        container-type: inline-size;
      }
    `,
  ],
  render: (props, context) => {
    const { locale } = useLocale(context);
    const { part, emit } = context;
    const slot = useRef<HTMLSlotElement>(null);
    // Rows written inside the list come after the rows of `items`; anything else written there is
    // left out.
    const [rows, setRows] = useState<readonly HTMLElement[]>([]);
    const written = rows.length > 0;
    useEffect(() => {
      const box = slot.current;
      if (box === null) return;
      const read = () => {
        setRows(writtenRows(box));
      };
      read();
      box.addEventListener("slotchange", read);
      return () => {
        box.removeEventListener("slotchange", read);
      };
    }, []);

    const items = props.items ?? [];
    // The rows in their order: those of `items`, then the written ones.
    const ids = [...items.map((item) => item.id), ...rows.map(idOf)];
    // A written row may say it starts open; else the `open` prop, else the first row.
    const marked = rows
      .filter((row) => row.hasAttribute("open"))
      .map((row) => idOf(row, rows.indexOf(row)));
    const asked = marked.length > 0 ? marked : (props.open ?? ids.slice(0, 1));
    // The page owns the rows open at the start: a new `open`, mode or list of rows resets them.
    const initial = initialOpen(asked, ids, props.mode);
    const [open, setOpen] = useOwnedState<readonly string[]>(initial, initial.join("\n"));

    // Written rows are the page's elements: the list sets what it owns on them, the open state
    // and, where the row names none, the heading level.
    useEffect(() => {
      rows.forEach((row, at) => {
        const state = row as HTMLElement & { open?: boolean; level?: number };
        state.open = open.includes(idOf(row, at));
        if (!row.hasAttribute("level")) state.level = props.level;
      });
    }, [rows, open, props.level]);

    const toggle = (id: string) => {
      const next = toggled(open, id, props.mode);
      setOpen(next);
      emit("toggle", { id, open: next.includes(id) });
    };
    // A written row is listened to on itself: its events never cross the list's own tree.
    const latest = useRef(toggle);
    latest.current = toggle;
    useEffect(() => {
      const stops = rows.map((row, at) => {
        const listen = (event: Event) => {
          // A row of the list speaks through the list: its own toggle stops here.
          event.stopPropagation();
          latest.current(idOf(row, at));
        };
        row.addEventListener("nd-disclosure-row:toggle", listen);
        return () => {
          row.removeEventListener("nd-disclosure-row:toggle", listen);
        };
      });
      return () => {
        for (const stop of stops) stop();
      };
    }, [rows]);

    /** The rows of the list in order: the drawn ones, then the written ones. */
    const allRows = (root: HTMLElement): HTMLElement[] => [
      ...Array.from(root.querySelectorAll<HTMLElement>("nd-disclosure-row")),
      ...rows,
    ];

    return (
      <div
        class={rootClass(props.theme, true, "root")}
        onKeyDown={(event) => {
          const list = allRows(event.currentTarget);
          const at = list.indexOf(event.target as HTMLElement);
          const target =
            at === -1 ? undefined : rovingIndex(event.key, at, list.length, "vertical");
          if (target === undefined) return;
          event.preventDefault();
          list[target]?.focus();
        }}
        {...on("nd-disclosure-row:toggle", (_detail, event) => {
          const at = allRows(event.currentTarget as HTMLElement).indexOf(
            event.target as HTMLElement,
          );
          const id = ids[at];
          if (id !== undefined) toggle(id);
        })}
      >
        {items.map((item, at) => (
          <nd-disclosure-row
            exportparts={EXPORT_PARTS["nd-disclosure-row"]}
            level={props.level}
            part={part("row")}
            key={item.id}
            style={{ "--nd-i": at }}
            heading={item.heading}
            text={item.text}
            open={open.includes(item.id)}
            locale={locale}
          />
        ))}
        <slot ref={slot} hidden={!written} />
      </div>
    );
  },
});
