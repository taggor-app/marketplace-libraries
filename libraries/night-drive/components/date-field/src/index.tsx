/**
 * Date field (`nd-date-field`): a field that picks a day from a calendar that opens under it.
 *
 * - the calendar floats in the browser's top layer, so nothing on the page covers or clips it,
 *   and springs open; the month slides in the direction of travel;
 * - the WAI-ARIA date picker: the focus moves into the calendar, the arrows move by day and by
 *   week, Home and End go to the ends of the week, Page Up and Page Down change the month (with
 *   Shift, the year), Enter picks and Escape closes;
 * - the day shows in the site's language, and the week starts where that language starts it;
 * - `min` and `max` bound the days that can be picked;
 * - a form field: it submits the day as `YYYY-MM-DD` under the element's `name`, and with
 *   `required` an empty field holds its form back;
 * - built from other Night Drive components: `nd-icon-button` (previous and next month).
 */
import { defineTaggorComponent, formatDate, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { directedKey } from "../../../shared/direction";
import { on } from "../../../shared/events";
import {
  describedBy,
  DISABLED_PROP,
  ERROR_PROP,
  FieldMessage,
  HINT_PROP,
  useFieldCheck,
} from "../../../shared/fields";
import { Icon, iconStyles } from "../../../shared/icons";
import { useSeen } from "../../../shared/motion";
import { EXPORT_PARTS } from "../../../shared/parts";
import { popupStyles, usePopup, usePressOutside } from "../../../shared/popup";
import { useOwnedState } from "../../../shared/state";
import { fieldStyles, surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import { addMonths, clampDay, dayOf, movedDay, todayOf, weeksOf } from "./days";
import type { Day } from "./days";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const WEEK_STARTS = ["auto", "monday", "sunday"] as const;

/** The first day of the week in a language: 0 for Sunday, 1 for Monday. */
const weekStartOf = (locale: string): number => {
  try {
    const info = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const first = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay;
    return first === 7 ? 0 : 1;
  } catch {
    return 1;
  }
};

export default defineTaggorComponent({
  name: "nd-date-field",
  tag: "nd-date-field",
  title: "Date field",
  description:
    "A field that picks a day from a calendar: it springs open over the page, the month slides as it changes and the arrow keys walk the days.",
  props: {
    value: prop.date({
      description: "The day the field starts on, as YYYY-MM-DD; none by default.",
    }),
    min: prop.date({ description: "The first day that can be picked." }),
    max: prop.date({ description: "The last day that can be picked." }),
    label: prop.string({ maxLength: 80, description: "The field's label." }),
    hint: HINT_PROP,
    weekStart: prop.enum({
      values: [...WEEK_STARTS],
      default: "auto",
      description: "The first day of the week; auto follows the site's language.",
    }),
    required: prop.boolean({ description: "A day must be chosen to send its form." }),
    error: ERROR_PROP,
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor chose a day, or cleared the field (an empty value).",
      detail: {
        type: "object",
        fields: { value: { type: "string", maxLength: 10 } },
        required: ["value"],
      },
      composed: false,
    },
  },
  parts: {
    label: { description: "The label." },
    field: { description: "The field that opens the calendar." },
    calendar: { description: "The calendar." },
    day: { description: "Each day." },
  },
  cssVars: { ...ND_CSS_VARS },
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
        display: grid;
        gap: 6px;
        width: 100%;
      }
      .cap {
        font-weight: 600;
      }
      .field .nd-icon {
        font-size: 17px;
        color: var(--g-ink2);
      }
      .cal {
        --cell: 38px;
        display: grid;
        gap: 8px;
        padding: 12px;
      }
      .bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .month {
        margin: 0;
        font-size: 15px;
        font-weight: 650;
        text-transform: capitalize;
      }
      .day:focus-visible,
      .foot button:focus-visible {
        outline: 2px solid var(--g-a-text);
        outline-offset: 1px;
      }
      .grid {
        border-collapse: collapse;
        animation: turn 0.4s var(--g-out);
      }
      .grid.back {
        animation-name: turn-back;
      }
      @keyframes turn {
        from {
          opacity: 0;
          transform: translateX(calc(14px * var(--nd-dir)));
        }
      }
      @keyframes turn-back {
        from {
          opacity: 0;
          transform: translateX(calc(-14px * var(--nd-dir)));
        }
      }
      .grid th {
        width: var(--cell);
        height: 28px;
        padding: 0;
        font-size: 12px;
        font-weight: 650;
        text-transform: capitalize;
        color: var(--g-ink3);
      }
      .grid td {
        padding: 0;
      }
      .day {
        display: grid;
        place-items: center;
        width: var(--cell);
        height: var(--cell);
        padding: 0;
        font: inherit;
        font-size: 14px;
        font-variant-numeric: tabular-nums;
        color: var(--g-ink);
        background-color: transparent;
        border: 0;
        border-radius: 50%;
        cursor: pointer;
        transition:
          background-color 0.15s linear,
          transform 0.5s var(--g-spring);
      }
      .day.out {
        color: var(--g-ink3);
      }
      .day.today {
        font-weight: 700;
        color: var(--g-a-text);
        box-shadow: inset 0 0 0 1.5px var(--g-a-soft);
      }
      .day:hover:not([aria-disabled="true"], .on) {
        background-color: var(--g-a-soft);
      }
      .day:active:not([aria-disabled="true"]) {
        transform: scale(0.88);
      }
      .day.on {
        font-weight: 700;
        color: var(--g-on-a);
        background-color: var(--g-a);
        box-shadow:
          var(--g-glare),
          0 6px 14px -6px var(--g-a-glow);
      }
      .day[aria-disabled="true"] {
        color: var(--g-ink3);
        opacity: 0.45;
        cursor: not-allowed;
      }
      .foot {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        padding-top: 8px;
        box-shadow: 0 -1px 0 var(--g-line);
      }
      .foot button {
        padding: 6px 10px;
        font: inherit;
        font-size: 13px;
        font-weight: 650;
        color: var(--g-a-text);
        background-color: transparent;
        border: 0;
        border-radius: 999px;
        cursor: pointer;
      }
      .foot button:hover {
        background-color: var(--g-a-soft);
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const calendar = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const min = dayOf(props.min);
    const max = dayOf(props.max);
    const today = clampDay(todayOf(new Date()), min, max);
    // The page owns the starting day: a new `value` moves the field.
    const [value, setValue] = useOwnedState(dayOf(props.value));
    const [open, setOpen] = useState(false);
    // The day the keyboard is on; its month is the month shown.
    const [focused, setFocused] = useState<Day>(value ?? today);
    const [back, setBack] = useState(false);
    const [touched, setTouched] = useState(false);

    const weekStart =
      props.weekStart === "auto" ? weekStartOf(locale) : props.weekStart === "sunday" ? 0 : 1;
    const weeks = weeksOf(focused, weekStart);
    const month = focused.slice(0, 7);
    const allowed = (day: Day) => clampDay(day, min, max) === day;
    const { disabled, error } = useFieldCheck({
      value: value ?? null,
      anchor: trigger,
      given: props.error,
      missing: props.required && value === undefined,
      shown: touched && !open,
      required: t("required"),
      disabled: props.disabled,
    });
    const hint = givenText(props.hint);
    const label = givenText(props.label) ?? "";

    usePopup(trigger, calendar, open);
    usePressOutside(root, open, () => {
      setOpen(false);
      setTouched(true);
    });
    // The focus follows the focused day while the calendar is open.
    useEffect(() => {
      if (open) calendar.current?.querySelector<HTMLElement>(`[data-day="${focused}"]`)?.focus();
    }, [open, focused]);

    const move = (to: Day) => {
      const next = clampDay(to, min, max);
      setBack(next < focused);
      setFocused(next);
    };
    const hide = (refocus: boolean) => {
      setOpen(false);
      setTouched(true);
      if (refocus) trigger.current?.focus();
    };
    const pick = (day: Day | undefined) => {
      hide(true);
      if (day === value) return;
      setValue(day);
      emit("change", { value: day ?? "" });
    };

    return (
      <div class={rootClass(props.theme, seen, "root", disabled && "nd-off")} ref={root}>
        <span class="nd-cap cap" id="label" part={part("label")}>
          {label}
        </span>
        <button
          type="button"
          class={cx("nd-field", "field", error !== undefined && "bad")}
          part={part("field")}
          ref={trigger}
          aria-haspopup="dialog"
          aria-expanded={open ? "true" : "false"}
          aria-controls="cal"
          aria-labelledby="label value"
          aria-describedby={describedBy(error, hint)}
          aria-required={props.required ? "true" : undefined}
          aria-invalid={error === undefined ? undefined : "true"}
          disabled={disabled}
          onClick={() => {
            if (open) {
              hide(false);
              return;
            }
            setFocused(value ?? today);
            setOpen(true);
          }}
        >
          <span class={cx(value === undefined && "none")} id="value">
            {value === undefined
              ? t("placeholder")
              : formatDate(locale, value, { dateStyle: "long" })}
          </span>
          <Icon name="calendar" />
        </button>
        <div
          class={cx("nd-pop", "nd-sheet", "cal", open && "open")}
          part={part("calendar")}
          ref={calendar}
          id="cal"
          role="dialog"
          popover="manual"
          aria-label={t("calendar")}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              hide(true);
              return;
            }
            if (!(event.target as Element).matches("[data-day]")) return;
            const next = movedDay(directedKey(event), focused, weekStart, event.shiftKey);
            if (next === undefined) return;
            event.preventDefault();
            move(next);
          }}
        >
          <div class="bar">
            <nd-icon-button
              exportparts={EXPORT_PARTS["nd-icon-button"]}
              size="sm"
              icon="chevron-left"
              label={t("previous")}
              locale={locale}
              {...on("nd-icon-button:press", () => {
                move(addMonths(focused, -1));
              })}
            >
              {t("previous")}
            </nd-icon-button>
            <p class="month" id="month" aria-live="polite">
              {formatDate(locale, `${month}-01`, { month: "long", year: "numeric" })}
            </p>
            <nd-icon-button
              exportparts={EXPORT_PARTS["nd-icon-button"]}
              size="sm"
              icon="chevron-right"
              label={t("next")}
              locale={locale}
              {...on("nd-icon-button:press", () => {
                move(addMonths(focused, 1));
              })}
            >
              {t("next")}
            </nd-icon-button>
          </div>
          <table class={cx("grid", back && "back")} key={month} role="grid" aria-labelledby="month">
            <thead>
              <tr>
                {(weeks[0] ?? []).map((day) => (
                  <th key={day} scope="col" abbr={formatDate(locale, day, { weekday: "long" })}>
                    {formatDate(locale, day, { weekday: "narrow" })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0]}>
                  {week.map((day) => {
                    const off = !allowed(day);
                    return (
                      <td
                        key={day}
                        role="gridcell"
                        aria-selected={day === value ? "true" : "false"}
                      >
                        <button
                          type="button"
                          class={cx(
                            "day",
                            !day.startsWith(month) && "out",
                            day === today && "today",
                            day === value && "on",
                          )}
                          part={part("day")}
                          data-day={day}
                          tabIndex={day === focused ? 0 : -1}
                          aria-label={formatDate(locale, day, { dateStyle: "full" })}
                          aria-current={day === today ? "date" : undefined}
                          aria-disabled={off ? "true" : undefined}
                          onClick={() => {
                            if (!off) pick(day);
                          }}
                        >
                          {Number(day.slice(8))}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div class="foot">
            <button
              type="button"
              onClick={() => {
                pick(undefined);
              }}
            >
              {t("clear")}
            </button>
            <button
              type="button"
              onClick={() => {
                pick(today);
              }}
            >
              {t("today")}
            </button>
          </div>
        </div>
        <FieldMessage error={error} hint={hint} />
      </div>
    );
  },
});
