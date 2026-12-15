/**
 * Select menu (`cb-select-menu`): a field that picks one option from a list that opens under it.
 *
 * - the WAI-ARIA select-only combobox: the focus stays on the field, the arrows move an active
 *   option, Enter or Space picks it, Escape closes, typing letters jumps to an option;
 * - the field is a key that presses down; the list is a card with a thick outline that pops out of
 *   the browser's top layer (nothing on the page covers or clips it), upward when there is no room
 *   below, and an accent key glides between rows under the active option;
 * - a form field: it submits the chosen id under the element's `name`, and with `required` an
 *   empty select holds its form back;
 * - options by props, so the page decides every text; the defaults are placeholders in the
 *   site's language.
 *
 * The field, the list and its options stay in one component on purpose: the field points at the
 * active option by id (`aria-activedescendant`), and ids do not cross a shadow root.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import {
  describedBy,
  DISABLED_PROP,
  ERROR_PROP,
  FieldMessage,
  HINT_PROP,
  useFieldCheck,
} from "../../../shared/fields";
import { Icon, iconStyles } from "../../../shared/icons";
import { popupStyles, usePopup, usePressOutside } from "../../../shared/popup";
import { useOwnedState } from "../../../shared/state";
import { fieldStyles, surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { movedOption, typedOption } from "./pick";
import type { Option } from "./pick";

/** How long typed letters count as one text, in milliseconds. */
const TYPE_MS = 600;

export default defineTaggorComponent({
  name: "cb-select-menu",
  tag: "cb-select-menu",
  title: "Select menu",
  description:
    "A field that picks one option from a list: the key presses down, the list pops out over the page, an accent key glides between rows and letters jump to an option.",
  props: {
    options: prop.array({
      description: "The options: an id (what is submitted), the text shown and an optional hint.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 80 },
          label: { type: "string", minLength: 1, maxLength: 80 },
          hint: { type: "string", maxLength: 40 },
        },
        required: ["id", "label"],
      },
      minItems: 1,
      maxItems: 200,
    }),
    selected: prop.string({
      maxLength: 80,
      description: "The id of the option the select starts on; none by default.",
    }),
    label: prop.string({ maxLength: 80, description: "The field's label." }),
    hint: HINT_PROP,
    required: prop.boolean({ description: "An option must be chosen to send its form." }),
    error: ERROR_PROP,
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor chose another option.",
      detail: {
        type: "object",
        fields: { selected: { type: "string", maxLength: 80 } },
        required: ["selected"],
      },
      composed: false,
    },
  },
  parts: {
    label: { description: "The label." },
    field: { description: "The field that opens the list." },
    list: { description: "The list of options." },
    option: { description: "Each option." },
  },
  cssVars: { ...CB_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    fieldStyles,
    iconStyles,
    popupStyles,
    css`
      .root {
        --row: 42px;
        display: grid;
        gap: 6px;
        width: 100%;
      }
      .cb-field {
        height: 50px;
        margin-bottom: var(--g-depth);
        padding-bottom: 3px;
      }
      .value {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cb-field .cb-icon {
        flex: none;
        width: 16px;
        height: 16px;
        color: var(--g-ink);
        transition: transform 0.45s var(--g-pop);
      }
      .cb-field[aria-expanded="true"] .cb-icon {
        transform: rotate(180deg);
      }
      .list {
        max-height: min(calc(var(--row) * 6.5 + 12px), 60vh);
        padding: 6px;
        overflow-y: auto;
        overscroll-behavior: contain;
        list-style: none;
      }
      .list-in {
        position: relative;
        display: grid;
        margin: 0;
        padding: 0;
      }
      .opt {
        position: relative;
        display: flex;
        align-items: center;
        gap: 10px;
        height: var(--row);
        padding: 0 12px;
        font-family: var(--g-round);
        font-size: 15px;
        font-weight: 700;
        border-radius: var(--g-r3);
        cursor: pointer;
        transition: color 0.15s linear;
      }
      .opt.active,
      .opt.active .side,
      .opt.active .cb-icon {
        color: var(--g-on-a);
      }
      .opt .name {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .opt[aria-selected="true"] .name {
        font-weight: 900;
      }
      .opt .side {
        flex: none;
        font-size: 13px;
        color: var(--g-ink2);
      }
      .opt .cb-icon {
        flex: none;
        width: 16px;
        height: 16px;
        color: var(--g-a-text);
        opacity: 0;
        transform: scale(0.3) rotate(-30deg);
        transition:
          opacity 0.15s linear,
          transform 0.45s var(--g-pop);
      }
      .opt[aria-selected="true"] .cb-icon {
        opacity: 1;
        transform: scale(1) rotate(0deg);
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    // The page owns the starting choice: a new `selected` moves the select.
    const [selected, setSelected] = useOwnedState(givenText(props.selected));
    const [touched, setTouched] = useState(false);
    const typed = useRef({ text: "", at: 0 });

    const options: readonly Option[] = props.options ?? [];
    const chosen = options.findIndex((option) => option.id === selected);
    const label = givenText(props.label);
    const { disabled, error } = useFieldCheck({
      value: chosen === -1 ? null : (options[chosen]?.id ?? null),
      anchor: trigger,
      given: props.error,
      missing: props.required && chosen === -1,
      shown: touched && !open,
      required: t("required"),
      disabled: props.disabled,
    });
    const hint = givenText(props.hint);

    usePopup(trigger, list, open, { match: true });
    usePressOutside(root, open, () => {
      setOpen(false);
    });
    // The active option stays in view while the keys move it.
    useEffect(() => {
      if (open && active >= 0)
        list.current?.querySelector(`#o-${String(active)}`)?.scrollIntoView?.({ block: "nearest" });
    }, [open, active]);

    const show = (at = chosen) => {
      if (disabled) return;
      setActive(Math.max(0, at));
      setOpen(true);
    };
    const hide = () => {
      setOpen(false);
      setTouched(true);
    };
    const pick = (at: number) => {
      const option = options[at];
      hide();
      if (option === undefined || option.id === selected) return;
      setSelected(option.id);
      emit("change", { selected: option.id });
    };
    const onKey = (event: KeyboardEvent) => {
      const { key } = event;
      if (key === "Escape" || key === "Tab") {
        if (open && key === "Escape") event.preventDefault();
        if (open) hide();
        return;
      }
      if (key === "Enter" || key === " ") {
        event.preventDefault();
        if (open) pick(active);
        else show();
        return;
      }
      const moved = movedOption(key, open ? active : chosen, options.length);
      if (moved !== undefined) {
        event.preventDefault();
        if (open) setActive(moved);
        else show(key === "ArrowUp" || key === "ArrowDown" ? chosen : moved);
        return;
      }
      if (key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
      // Letters typed in quick succession find an option; closed, they pick it right away.
      const now = Date.now();
      const text = now - typed.current.at > TYPE_MS ? key : typed.current.text + key;
      typed.current = { text, at: now };
      const found = typedOption(options, text, open ? active : chosen);
      if (found === -1) return;
      if (open) setActive(found);
      else pick(found);
    };

    return (
      <div class={rootClass(props.theme, "root", disabled && "cb-off")} ref={root}>
        {label === undefined ? null : (
          <span class="cb-cap" id="label" part={part("label")}>
            {label}
          </span>
        )}
        <button
          type="button"
          class={cx("cb-field", error !== undefined && "bad")}
          part={part("field")}
          ref={trigger}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open ? "true" : "false"}
          aria-controls="list"
          aria-labelledby={label === undefined ? "value" : "label value"}
          aria-describedby={describedBy(error, hint)}
          aria-activedescendant={open && active >= 0 ? `o-${String(active)}` : undefined}
          aria-required={props.required ? "true" : undefined}
          aria-invalid={error === undefined ? undefined : "true"}
          disabled={disabled}
          onClick={() => {
            if (open) hide();
            else show();
          }}
          onKeyDown={onKey}
          onBlur={() => {
            if (open) hide();
            else setTouched(true);
          }}
        >
          <span class={cx("value", chosen === -1 && "none")} id="value">
            {options[chosen]?.label ?? t("placeholder")}
          </span>
          <Icon name="chevron-down" />
        </button>
        <div
          class={cx("cb-pop", "cb-sheet", "list", open && "open")}
          part={part("list")}
          ref={list}
          popover="manual"
          style={{ "--at": String(Math.max(0, active)) }}
        >
          <ul
            class="list-in"
            id="list"
            role="listbox"
            aria-labelledby={label === undefined ? undefined : "label"}
            aria-label={label === undefined ? t("placeholder") : undefined}
          >
            <li class={cx("cb-glide", active < 0 && "off")} role="presentation" />
            {options.map((option, at) => (
              <li
                class={cx("opt", open && at === active && "active")}
                part={part("option")}
                key={option.id}
                id={`o-${String(at)}`}
                role="option"
                aria-selected={at === chosen ? "true" : "false"}
                onPointerMove={() => {
                  if (at !== active) setActive(at);
                }}
                onPointerDown={(event) => {
                  // The focus stays on the field, as the combobox pattern asks.
                  event.preventDefault();
                }}
                onClick={() => {
                  pick(at);
                }}
              >
                <span class="name">{option.label}</span>
                {givenText(option.hint) === undefined ? null : (
                  <span class="side">{option.hint}</span>
                )}
                <Icon name="check" />
              </li>
            ))}
          </ul>
        </div>
        <FieldMessage error={error} hint={hint} />
      </div>
    );
  },
});
