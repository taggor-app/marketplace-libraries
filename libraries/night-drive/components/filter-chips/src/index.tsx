/**
 * Filter chips (`nd-filter-chips`): a row of chips to turn on and off, for filtering a list.
 *
 * - a selected chip grows to fit a check that slides in;
 * - a "clear" chip with a rolling count comes in when something is selected, and keeps its place
 *   in the row at width 0 otherwise, so nothing jumps;
 * - chips come in one after the other on first sight, and turn on in view;
 * - a named group of toggle buttons; the count selected is announced;
 * - built from other Night Drive components: one `nd-chip` per chip.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { Icon, iconStyles } from "../../../shared/icons";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { Roll, rollStyles } from "../../../shared/roll";
import { useOwnedState } from "../../../shared/state";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { orderSelected, toggle } from "./chips";
import type { Chip } from "./chips";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-filter-chips",
  tag: "nd-filter-chips",
  title: "Filter chips",
  description:
    "Selectable chips: a selected chip grows to fit a check that slides in, and a clear chip with a rolling count appears.",
  props: {
    options: prop.array({
      description: "The chips; each has an id and a short label.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 30 },
        },
        required: ["id", "label"],
      },
      minItems: 1,
      maxItems: 12,
    }),
    selected: prop.array({
      description: "The ids of the chips selected; the filter follows a new list from the page.",
      items: { type: "string", minLength: 1, maxLength: 40 },
      maxItems: 12,
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor changed the selection.",
      detail: {
        type: "object",
        fields: {
          selected: { type: "array", items: { type: "string", maxLength: 40 }, maxItems: 12 },
        },
        required: ["selected"],
      },
    },
  },
  parts: {
    chip: { description: "Each chip." },
    clear: { description: "The clear chip." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    iconStyles,
    rollStyles,
    css`
      .root {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        container-type: inline-size;
      }
      .root > .nd-rise {
        display: flex;
      }
      /* The clear chip keeps its place in the row at width 0, so nothing jumps when it comes and goes. */
      .end {
        display: grid;
        grid-template-columns: 0fr;
        margin-inline-start: -8px;
        transition:
          grid-template-columns 0.55s var(--g-spring),
          margin-inline-start 0.55s var(--g-spring);
      }
      .end.show {
        grid-template-columns: 1fr;
        margin-inline-start: 0;
      }
      .end > span {
        min-width: 0;
        overflow: hidden;
        border-radius: 999px;
      }
      .clear {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 36px;
        padding: 0;
        padding-inline: 10px 8px;
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        white-space: nowrap;
        color: var(--g-ink2);
        background-color: transparent;
        border: 0;
        border-radius: 999px;
        cursor: pointer;
        opacity: 0;
        transform: scale(0.7);
        transition:
          opacity 0.2s linear,
          transform 0.5s var(--g-spring),
          color 0.2s linear,
          background-color 0.2s linear;
      }
      .end.show .clear {
        opacity: 1;
        transform: scale(1);
      }
      .clear:hover {
        color: var(--g-ink);
        background-color: var(--g-fill);
      }
      .clear:active {
        transform: scale(0.94);
        transition-duration: 0.12s;
      }
      .clear:focus-visible {
        outline-offset: -2px;
      }
      .clear .nd-icon {
        font-size: 12px;
        stroke-width: 2;
        transition: transform 0.45s var(--g-spring);
      }
      .clear:hover .nd-icon {
        transform: rotate(90deg);
      }
      .count {
        display: inline-grid;
        place-items: center;
        min-width: 20px;
        height: 20px;
        padding: 0 6px;
        font-size: 12px;
        line-height: 1;
        letter-spacing: 0;
        color: var(--g-on-a);
        background-color: var(--g-a);
        border-radius: 999px;
        box-shadow: var(--g-glare);
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);

    const chips: readonly Chip[] = props.options ?? [];
    const ids = chips.map((chip) => chip.id);
    // A key of the page's selection: the same ids give the same key, whatever the array.
    const given = orderSelected(props.selected ?? (props.options ? [] : ["sale"]), ids).join("\n");
    // The page owns the starting selection: a new `selected` or list of chips resets it.
    const [selected, setSelected] = useOwnedState<readonly string[]>(
      given === "" ? [] : given.split("\n"),
      given,
    );

    const change = (next: readonly string[]) => {
      const ordered = orderSelected(next, ids);
      setSelected(ordered);
      emit("change", { selected: ordered });
    };
    // Before first sight nothing shows as selected, so the chips turn on and "clear" comes in view.
    const count = seen ? selected.length : 0;
    // The last count above 0 stays in the badge while "clear" leaves, so it does not roll to 0.
    const shown = useRef(1);
    if (count > 0) shown.current = count;

    // Nothing to show until the page gives its content.
    if (chips.length === 0) return <div class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <div
        class={rootClass(props.theme, seen, "root")}
        ref={root}
        role="group"
        aria-label={t("label")}
      >
        {chips.map((chip, at) => (
          <span class="nd-rise" key={chip.id} style={{ "--nd-i": at }}>
            <nd-chip
              exportparts={EXPORT_PARTS["nd-chip"]}
              part={part("chip")}
              label={chip.label}
              pressed={seen && selected.includes(chip.id)}
              locale={locale}
              {...on("nd-chip:change", () => {
                change(toggle(selected, chip.id));
              })}
            >
              {chip.label}
            </nd-chip>
          </span>
        ))}
        <span class={cx("end", count > 0 && "show")}>
          <span>
            <button
              type="button"
              class="clear"
              part={part("clear")}
              disabled={count === 0}
              aria-label={t("clearAll", { n: shown.current })}
              onClick={() => {
                // The button is about to be disabled: the focus goes to the first chip, not the page.
                root.current?.querySelector<HTMLElement>("nd-chip")?.focus();
                change([]);
              }}
            >
              <Icon name="close" />
              <span aria-hidden="true">{t("clear")}</span>
              <span class="count nd-num">
                <Roll text={String(shown.current)} />
              </span>
            </button>
          </span>
        </span>
        <span class="nd-sr" role="status">
          {t("status", { n: selected.length })}
        </span>
      </div>
    );
  },
});
