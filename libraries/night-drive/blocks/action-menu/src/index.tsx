/**
 * Action menu (`nd-action-menu`): a button that opens a short list of actions.
 *
 * - the WAI-ARIA menu button: the arrows open the menu and move between items (wrapping), Home and
 *   End jump, Enter picks, Escape closes and gives the focus back to the button;
 * - the menu floats in the browser's top layer, so nothing covers or clips it, and springs open
 *   upward when there is no room below;
 * - with a `label` the button is a pill with a chevron; without one, or with `hideLabel`, it is
 *   a round "more" mark named by the label;
 * - an item is an action (`select` carries its id) or, with `link`, a link; `danger` colors a
 *   destructive one.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { DISABLED_PROP } from "../../../shared/fields";
import { Icon, iconStyles } from "../../../shared/icons";
import { focusNth, rovingIndex } from "../../../shared/keys";
import { LINK_FIELD } from "../../../shared/picture";
import { popupStyles, usePopup, usePressOutside } from "../../../shared/popup";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const ALIGNS = ["start", "end"] as const;

/** An item of the menu. */
interface Item {
  readonly id: string;
  readonly label: string;
  readonly link?: string | undefined;
  readonly danger?: boolean | undefined;
  readonly disabled?: boolean | undefined;
}

export default defineTaggorComponent({
  name: "nd-action-menu",
  tag: "nd-action-menu",
  title: "Action menu",
  description:
    "A button that opens a short list of actions: the menu springs open over the page, the arrows move between items and Escape closes it.",
  props: {
    items: prop.array({
      description:
        "The actions: an id and the text shown; link makes the item a link, danger marks a destructive one, disabled dims it.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 60 },
          link: LINK_FIELD,
          danger: { type: "boolean" },
          disabled: { type: "boolean" },
        },
        required: ["id", "label"],
      },
      minItems: 1,
      maxItems: 12,
    }),
    label: prop.string({
      maxLength: 60,
      description: "The button's visible text, and its accessible name.",
    }),
    hideLabel: prop.boolean({
      description:
        "Keeps the label for screen readers only: the button is a round mark with three dots. Also the look of a menu without a label.",
    }),
    align: prop.enum({
      values: [...ALIGNS],
      default: "start",
      description: "Which edge of the button the menu lines up with.",
    }),
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    select: {
      description: "The visitor picked an action.",
      detail: {
        type: "object",
        fields: { id: { type: "string", maxLength: 40 } },
        required: ["id"],
      },
    },
  },
  parts: {
    button: { description: "The button that opens the menu." },
    menu: { description: "The menu." },
    item: { description: "Each item." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    iconStyles,
    popupStyles,
    css`
      .nd {
        display: inline-block;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        height: 42px;
        padding: 0 16px;
        font: inherit;
        font-size: 15px;
        font-weight: 600;
        color: var(--g-ink);
        background-color: var(--g-fill);
        border: 0;
        border-radius: var(--g-pill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        cursor: pointer;
        transition:
          background-color 0.2s linear,
          box-shadow 0.2s linear,
          transform 0.5s var(--g-spring);
      }
      .btn.round {
        width: 42px;
        padding: 0;
        font-size: 18px;
      }
      .btn:hover:not([disabled]),
      .btn[aria-expanded="true"] {
        background-color: var(--g-fill2);
        box-shadow: inset 0 0 0 1px var(--g-ink3);
      }
      .btn:active:not([disabled]) {
        transform: scale(0.95);
      }
      .btn[disabled] {
        cursor: not-allowed;
      }
      .btn .chev {
        font-size: 14px;
        color: var(--g-ink2);
        transition: transform 0.5s var(--g-spring);
      }
      .btn[aria-expanded="true"] .chev {
        transform: rotate(180deg);
      }
      .menu {
        display: grid;
        min-width: 180px;
        padding: 6px;
        color: var(--g-ink);
        background-color: light-dark(#ffffff, #2e2b26);
        border-radius: var(--g-r2);
        box-shadow:
          inset 0 0 0 1px var(--g-line),
          var(--g-shadow),
          0 24px 48px -20px color-mix(in oklab, #000000 40%, transparent);
      }
      .item {
        display: flex;
        align-items: center;
        min-height: 40px;
        padding: 0 12px;
        font: inherit;
        font-size: 15px;
        color: inherit;
        text-align: start;
        text-decoration: none;
        background-color: transparent;
        border: 0;
        border-radius: var(--g-r3);
        cursor: pointer;
        opacity: 0;
        transform: translateY(-6px);
      }
      .open .item {
        opacity: 1;
        transform: translateY(0);
        transition:
          opacity 0.3s linear,
          transform 0.5s var(--g-spring),
          background-color 0.15s linear;
        transition-delay: calc(var(--i) * 30ms), calc(var(--i) * 30ms), 0s;
      }
      .item:hover:not([aria-disabled="true"]),
      .item:focus-visible {
        outline: none;
        background-color: var(--g-a-soft);
      }
      .item.danger {
        color: var(--g-bad);
      }
      .item.danger:hover:not([aria-disabled="true"]),
      .item.danger:focus-visible {
        background-color: color-mix(in oklab, var(--g-bad) 14%, transparent);
      }
      .item[aria-disabled="true"] {
        color: var(--g-ink3);
        cursor: not-allowed;
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    // The item that takes the focus when the menu opens: the first, or the last after Arrow Up.
    const [entry, setEntry] = useState(0);

    const items: readonly Item[] = props.items ?? [];
    const name = givenText(props.label) ?? t("name");
    // The words show on the button only when the page gave them and did not hide them.
    const label = givenText(props.label) === undefined || props.hideLabel ? undefined : name;
    const focusItem = (at: number) => {
      if (menu.current !== null) focusNth(menu.current, "[role=menuitem]", at);
    };

    usePopup(button, menu, open, { align: props.align });
    usePressOutside(root, open, () => {
      setOpen(false);
    });
    useEffect(() => {
      if (open) focusItem(entry);
    }, [open]);

    const show = (at: number) => {
      if (props.disabled) return;
      setEntry(at);
      setOpen(true);
    };
    const hide = (refocus: boolean) => {
      setOpen(false);
      if (refocus) button.current?.focus();
    };
    const pick = (item: Item, event: Event) => {
      if (item.disabled === true) {
        event.preventDefault();
        return;
      }
      hide(givenText(item.link) === undefined);
      emit("select", { id: item.id });
    };

    return (
      <div class={rootClass(props.theme, props.disabled && "nd-off")} ref={root}>
        <button
          type="button"
          class={cx("btn", label === undefined && "round")}
          part={part("button")}
          ref={button}
          aria-haspopup="menu"
          aria-expanded={open ? "true" : "false"}
          aria-controls="menu"
          aria-label={label === undefined ? name : undefined}
          disabled={props.disabled}
          onClick={() => {
            if (open) hide(false);
            else show(0);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            show(event.key === "ArrowDown" ? 0 : items.length - 1);
          }}
        >
          {label === undefined ? (
            <Icon name="more" />
          ) : (
            <>
              {label}
              <Icon name="chevron-down" class="chev" />
            </>
          )}
        </button>
        <div
          class={cx("nd-pop", "menu", open && "open")}
          part={part("menu")}
          ref={menu}
          id="menu"
          role="menu"
          popover="manual"
          aria-label={name}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              hide(true);
              return;
            }
            if (event.key === "Tab") {
              hide(false);
              return;
            }
            const all = Array.from(
              event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]"),
            );
            const at = all.indexOf(event.target as HTMLElement);
            const next = rovingIndex(event.key, at, all.length, "vertical");
            if (next === undefined) return;
            event.preventDefault();
            focusItem(next);
          }}
        >
          {items.map((item, at) => {
            const link = givenText(item.link);
            const shared = {
              class: cx("item", item.danger === true && "danger"),
              part: part("item"),
              role: "menuitem" as const,
              tabIndex: -1,
              "aria-disabled": item.disabled === true ? ("true" as const) : undefined,
              style: { "--i": String(at) },
              onClick: (event: Event) => {
                pick(item, event);
              },
            };
            return link === undefined || item.disabled === true ? (
              <button type="button" key={item.id} {...shared}>
                {item.label}
              </button>
            ) : (
              <a key={item.id} href={link} {...shared}>
                {item.label}
              </a>
            );
          })}
        </div>
      </div>
    );
  },
});
