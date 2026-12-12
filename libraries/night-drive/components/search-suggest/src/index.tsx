/**
 * Search suggest (`nd-search-suggest`): a search field that suggests as the visitor types.
 *
 * - the WAI-ARIA combobox with a listbox: the focus stays in the field, the arrow keys move an
 *   active row (`aria-activedescendant`), Enter picks it and Escape closes the list, then
 *   clears;
 * - a list that grows with a spring to the number of rows, rows that come in one after the
 *   other, the matched text highlighted and a highlight that glides from row to row;
 * - a row of recent chips while the field is empty;
 * - suggestions that come from props: the component fetches nothing. By default it filters the
 *   `items` itself and what was typed never leaves it. With `remote` the site finds the results:
 *   `search` carries the typed text to the page, which answers by setting `items` (and `loading`
 *   meanwhile);
 * - an item with a `link` takes the visitor there when picked; Enter with nothing to pick emits
 *   `submit`, for a results page;
 * - a list that lives inside the component's box, in the flow (no overlay on the page);
 * - built from other Night Drive components: the recent searches are `nd-chip`s and the clear
 *   control is an `nd-icon-button`.
 *
 * The field, the list and its options stay in one component on purpose: the field points at the
 * active option by id (`aria-activedescendant`), and ids do not cross a shadow root.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { Icon, iconStyles } from "../../../shared/icons";
import { LINK_FIELD } from "../../../shared/picture";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { fieldStyles, surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { findMatches, listMatches, moveActive, segments } from "./match";
import type { Item } from "./match";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** The most rows the list shows. */
const MAX_ROWS = 6;

/** How long the field waits after the last key before it asks the site to search. */
export const SEARCH_WAIT_MS = 250;

export default defineTaggorComponent({
  name: "nd-search-suggest",
  tag: "nd-search-suggest",
  title: "Search suggest",
  description:
    "A search field with suggestions: the list filters as you type, or shows the results the site finds; the match is highlighted and an active row glides with the arrow keys.",
  props: {
    items: prop.array({
      description:
        "What the field can suggest, in the site's language; kind is a short category, link is where picking the item goes. With remote: the results of the last search.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 80 },
          kind: { type: "string", maxLength: 20 },
          link: LINK_FIELD,
        },
        required: ["id", "label"],
      },
      maxItems: 100,
    }),
    recent: prop.array({
      description:
        "Ids of the items shown as chips while the field is empty; they name items of the items prop.",
      items: { type: "string", minLength: 1, maxLength: 40 },
      maxItems: 6,
    }),
    remote: prop.boolean({
      description:
        "The site finds the results: the field emits search with the typed text and shows items as given, unfiltered.",
    }),
    wait: prop.number({
      integer: true,
      min: 0,
      max: 2000,
      default: SEARCH_WAIT_MS,
      description:
        "With remote: how long the field waits after the last key before it emits search, in milliseconds.",
    }),
    hideCheck: prop.boolean({
      description: "Keeps the magnifier after a pick, instead of turning it into a check.",
    }),
    loading: prop.boolean({
      description: "With remote: results are on their way, so the field shows it is searching.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    select: {
      description: "The visitor picked a suggestion or a recent chip; only the item's id leaves.",
      detail: {
        type: "object",
        fields: { id: { type: "string", maxLength: 40 } },
        required: ["id"],
      },
    },
    search: {
      description:
        "With remote: the visitor stopped typing; the page finds results for the text and sets items. An empty text means the field was cleared.",
      detail: {
        type: "object",
        fields: { query: { type: "string", maxLength: 200 } },
        required: ["query"],
      },
    },
    submit: {
      description: "The visitor pressed Enter with no suggestion to pick: the text to search for.",
      detail: {
        type: "object",
        fields: { query: { type: "string", minLength: 1, maxLength: 200 } },
        required: ["query"],
      },
    },
  },
  parts: {
    panel: { description: "The surface around the field and the list." },
    input: { description: "The search field." },
    option: { description: "Each suggestion." },
    chip: { description: "Each recent chip." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    fieldStyles,
    iconStyles,
    css`
      .root {
        --row: 44px;
        --n: 0;
        --at: 0;
        width: 100%;
        max-width: 440px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .panel {
        padding: 8px;
        border-radius: var(--g-r2);
        transition:
          opacity 0.5s var(--g-out),
          transform 0.8s var(--g-spring),
          box-shadow 0.3s linear;
      }
      .nd-wait .panel {
        opacity: 0;
        transform: translateY(16px) scale(0.98);
      }
      .panel:focus-within {
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-a) 40%, var(--g-line));
      }
      .field {
        position: relative;
      }
      .input {
        height: 48px;
        padding: 0 46px 0 44px;
        font-size: 16px;
        border-radius: calc(var(--g-r2) - 6px);
      }
      .glass,
      .tick {
        position: absolute;
        inset: 0 auto 0 14px;
        width: 18px;
        height: 18px;
        margin-block: auto;
        fill: none;
        stroke: var(--g-ink2);
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
        pointer-events: none;
        transition:
          opacity 0.2s linear,
          transform 0.5s var(--g-spring),
          stroke 0.2s linear;
      }
      .field:focus-within .glass {
        stroke: var(--g-a-text);
        transform: scale(1.1) rotate(-8deg);
      }
      .tick {
        stroke: var(--g-a-text);
        stroke-width: 2.2;
        opacity: 0;
        transform: scale(0.4);
      }
      .tick path {
        stroke-dasharray: 20;
        stroke-dashoffset: 20;
        transition: stroke-dashoffset 0.4s 0.1s var(--g-out);
      }
      .root.busy .glass {
        animation: seek 0.9s var(--g-out) infinite alternate;
      }
      @keyframes seek {
        to {
          opacity: 0.35;
          transform: scale(0.86);
        }
      }
      .root.picked .glass {
        opacity: 0;
        transform: scale(0.4);
      }
      .root.picked .tick {
        opacity: 1;
        transform: scale(1);
      }
      .root.picked .tick path {
        stroke-dashoffset: 0;
      }
      .clear {
        position: absolute;
        inset: 0 8px 0 auto;
        height: 32px;
        margin-block: auto;
        opacity: 0;
        transform: scale(0.5);
        visibility: hidden;
        transition:
          opacity 0.2s linear,
          transform 0.45s var(--g-spring),
          visibility 0s 0.2s;
      }
      .clear.on {
        opacity: 1;
        transform: scale(1);
        visibility: visible;
        transition-delay: 0s;
      }
      /* The recent chips fold away (a grid row from 1fr to 0fr) while the list takes their place. */
      .fold {
        display: grid;
        grid-template-rows: 1fr;
        transition: grid-template-rows 0.5s var(--g-spring);
      }
      .fold.shut {
        grid-template-rows: 0fr;
      }
      .recent {
        min-height: 0;
        overflow: hidden;
        visibility: visible;
        transition:
          visibility 0s,
          opacity 0.25s linear;
      }
      .fold.shut .recent {
        visibility: hidden;
        opacity: 0;
        transition:
          visibility 0s 0.3s,
          opacity 0.2s linear;
      }
      .recent-in {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        padding: 10px 6px 4px;
      }
      .cap {
        margin: 0 4px 0 0;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.02em;
        color: var(--g-ink3);
      }
      .list {
        position: relative;
        height: calc(var(--n) * var(--row));
        margin: 0;
        padding: 0;
        overflow: hidden;
        list-style: none;
        transition:
          height 0.5s var(--g-spring),
          margin-top 0.3s var(--g-out);
      }
      .list.open {
        margin-top: 8px;
      }
      .opt {
        position: relative;
        display: grid;
        grid-template-columns: 18px 1fr auto;
        align-items: center;
        gap: 12px;
        height: var(--row);
        padding: 0 12px 0 14px;
        font-size: 15px;
        color: var(--g-ink2);
        border-radius: var(--g-r3);
        cursor: pointer;
        animation: in 0.5s var(--g-spring) both;
        animation-delay: calc(var(--nd-i, 0) * 40ms);
        transition: color 0.2s linear;
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(10px);
        }
      }
      .opt[aria-selected="true"] {
        color: var(--g-ink);
      }
      .opt .nd-icon {
        font-size: 16px;
        color: var(--g-ink3);
        transition:
          color 0.2s linear,
          transform 0.45s var(--g-spring);
      }
      .opt[aria-selected="true"] .nd-icon {
        color: var(--g-a-text);
        transform: translateX(calc(3px * var(--nd-dir)));
      }
      .name {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .name mark {
        font-weight: 680;
        color: var(--g-a-text);
        background-color: transparent;
      }
      .kind {
        font-size: 12px;
        font-weight: 600;
        color: var(--g-ink3);
      }
      .none {
        margin: 8px 0 0;
        padding: 12px 14px;
        font-size: 14px;
        color: var(--g-ink2);
        animation: in 0.5s var(--g-spring) both;
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const seen = useSeen(root);
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);
    const [picked, setPicked] = useState<string | undefined>(undefined);
    const [closed, setClosed] = useState(false);

    const items: readonly Item[] = props.items ?? [];
    const recentIds = props.recent ?? [];
    const recent = recentIds
      .map((id) => items.find((item) => item.id === id))
      .filter((item) => item !== undefined);

    const remote = props.remote;
    const loading = remote && props.loading;
    const typed = query.trim() !== "" && picked === undefined;
    const matches =
      !typed || closed
        ? []
        : remote
          ? listMatches(items, query, MAX_ROWS)
          : findMatches(items, query, MAX_ROWS);
    const open = matches.length > 0;
    const at = open ? Math.min(Math.max(0, active), matches.length - 1) : -1;

    // With `remote`, the page learns what was typed once the visitor pauses.
    const asked = useRef("");
    useEffect(() => {
      if (!remote || picked !== undefined) return;
      const text = query.trim().slice(0, 200);
      if (text === asked.current) return;
      const timer = setTimeout(() => {
        asked.current = text;
        emit("search", { query: text });
      }, props.wait);
      return () => {
        clearTimeout(timer);
      };
    }, [remote, query, picked, props.wait]);

    const pick = (item: Item) => {
      setQuery(item.label);
      setPicked(item.label);
      emit("select", { id: item.id });
      const link = givenText(item.link);
      if (link !== undefined) window.location.assign(link);
    };
    const clear = () => {
      setQuery("");
      setPicked(undefined);
      setClosed(false);
      input.current?.focus();
    };

    const status =
      picked !== undefined
        ? t("picked", { label: picked })
        : !typed || closed
          ? ""
          : loading
            ? t("searching")
            : matches.length === 0
              ? t("none")
              : matches.length === 1
                ? t("one")
                : t("count", { n: matches.length, count: matches.length });

    return (
      <div
        class={rootClass(
          props.theme,
          seen,
          "root",
          picked !== undefined && !props.hideCheck && "picked",
          loading && typed && "busy",
        )}
        ref={root}
        style={{ "--n": String(matches.length), "--at": String(Math.max(0, at)) }}
      >
        <div class="nd-tile panel" part={part("panel")}>
          <div class="field">
            <input
              class="nd-field input"
              part={part("input")}
              ref={input}
              type="text"
              role="combobox"
              aria-label={t("label")}
              aria-expanded={open ? "true" : "false"}
              aria-controls="list"
              aria-autocomplete="list"
              aria-activedescendant={at >= 0 ? `o-${String(at)}` : undefined}
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              enterkeyhint="search"
              placeholder={t("placeholder")}
              value={query}
              onInput={(event) => {
                setQuery(event.currentTarget.value);
                setPicked(undefined);
                setClosed(false);
                setActive(0);
              }}
              onKeyDown={(event) => {
                const next = moveActive(at, event.key, matches.length);
                if (next !== undefined) {
                  event.preventDefault();
                  setActive(next);
                } else if (event.key === "Enter") {
                  const match = matches[at];
                  const text = query.trim().slice(0, 200);
                  if (match !== undefined) {
                    event.preventDefault();
                    pick(match.item);
                  } else if (text !== "" && picked === undefined) {
                    event.preventDefault();
                    emit("submit", { query: text });
                  }
                } else if (event.key === "Escape" && query !== "") {
                  event.preventDefault();
                  if (open) setClosed(true);
                  else clear();
                }
              }}
            />
            <svg class="glass" viewBox="0 0 18 18" aria-hidden="true">
              <circle cx="8" cy="8" r="5.2" />
              <path d="M12 12l3.6 3.6" />
            </svg>
            {props.hideCheck ? null : (
              <svg class="tick" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M3.6 9.6l3.4 3.4 7.4-8" pathLength={20} />
              </svg>
            )}
            <nd-icon-button
              exportparts={EXPORT_PARTS["nd-icon-button"]}
              class={cx("clear", query !== "" && "on")}
              size="sm"
              icon="close"
              label={t("clear")}
              locale={locale}
              {...on("nd-icon-button:press", clear)}
            >
              {t("clear")}
            </nd-icon-button>
          </div>

          {recent.length === 0 ? null : (
            <div class={cx("fold", query !== "" && "shut")}>
              <div class="recent" role="group" aria-label={t("recent")}>
                <div class="recent-in">
                  <p class="cap" aria-hidden="true">
                    {t("recent")}
                  </p>
                  {recent.map((item, order) => (
                    <span class="nd-rise" key={item.id} style={{ "--nd-i": order }}>
                      <nd-chip
                        exportparts={EXPORT_PARTS["nd-chip"]}
                        part={part("chip")}
                        plain
                        icon="clock"
                        label={item.label}
                        locale={locale}
                        {...on("nd-chip:press", () => {
                          pick(item);
                        })}
                      >
                        {item.label}
                      </nd-chip>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <ul
            class={cx("list", open && "open")}
            id="list"
            role="listbox"
            aria-label={t("suggestions")}
          >
            <li class={cx("nd-glide", at < 0 && "off")} role="presentation" />
            {matches.map((match, row) => {
              const [before, hit, after] = segments(match);
              return (
                <li
                  class="opt"
                  part={part("option")}
                  key={match.item.id}
                  id={`o-${String(row)}`}
                  role="option"
                  aria-selected={row === at ? "true" : "false"}
                  style={{ "--nd-i": String(row) }}
                  onPointerMove={() => {
                    if (row !== at) setActive(row);
                  }}
                  onPointerDown={(event) => {
                    // The focus stays in the field, as the combobox pattern asks.
                    event.preventDefault();
                  }}
                  onClick={() => {
                    pick(match.item);
                    input.current?.focus();
                  }}
                >
                  <Icon name="arrow-right" />
                  <span class="name">
                    {before}
                    {hit === "" ? null : <mark>{hit}</mark>}
                    {after}
                  </span>
                  {match.item.kind === undefined ? null : (
                    <span class="kind">{match.item.kind}</span>
                  )}
                </li>
              );
            })}
          </ul>
          {typed && !closed && matches.length === 0 ? (
            <p class="none">{t(loading ? "searching" : "none")}</p>
          ) : null}
        </div>
        <span class="nd-sr" role="status">
          {status}
        </span>
      </div>
    );
  },
});
