/**
 * Countdown timer (`nd-countdown-timer`): the time left until a moment, for a launch, a sale or an
 * event.
 *
 * - days, hours, minutes and seconds on tiles whose digits roll like an odometer as they change
 *   (the days only while there are some left when it starts, so nothing jumps on the way);
 * - a tick that lands as each second turns, read from the clock every time (never counted), and
 *   that only runs while the timer is on screen (`useVisible`): off screen it wakes once, at the
 *   end, so `end` is never missed;
 * - when the moment comes the tiles light up once and `end` is emitted, for the page to move on;
 * - a `role="timer"` read as one sentence to the minute ("Time left: 3 days, 4 hours, 12
 *   minutes"), the tiles hidden from assistive technology; the digits simply change under
 *   `prefers-reduced-motion`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useSeen, useVisible } from "../../../shared/motion";
import { Roll, rollStyles } from "../../../shared/roll";
import { sizeProp } from "../../../shared/sizes";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { endOf, leftUntil, nextTick, UNITS } from "./countdown";
import type { Unit } from "./countdown";

/** The longest a browser waits on one timer (about 24.8 days); a farther end waits for the page. */
const LONGEST_WAIT_MS = 2 ** 31 - 1;

export default defineTaggorComponent({
  name: "nd-countdown-timer",
  tag: "nd-countdown-timer",
  title: "Countdown timer",
  description:
    "The time left until a moment: days, hours, minutes and seconds on tiles whose digits roll as they change, lighting up when the moment comes.",
  props: {
    until: prop.string({
      format: "date-time",
      maxLength: 40,
      description:
        "The moment it counts down to: an ISO date and time with its offset, like 2027-03-01T09:00:00-03:00.",
    }),
    size: sizeProp([20, 28, 40, 56, 72], "tall (the digits)"),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    end: {
      description: "The moment came while the timer was on the page.",
      detail: { type: "object", fields: {} },
    },
  },
  parts: {
    unit: { description: "Each tile: its digits and its name." },
    digits: { description: "The digits of a tile." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    rollStyles,
    css`
      .row {
        --fs: 40px;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: calc(var(--fs) * 0.25);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .row.xs {
        --fs: 20px;
      }
      .row.sm {
        --fs: 28px;
      }
      .row.lg {
        --fs: 56px;
      }
      .row.xl {
        --fs: 72px;
      }
      .unit {
        display: grid;
        justify-items: center;
        gap: calc(var(--fs) * 0.14);
        min-width: calc(var(--fs) * 1.9);
        padding: calc(var(--fs) * 0.32) calc(var(--fs) * 0.26) calc(var(--fs) * 0.26);
        border-radius: var(--g-r2);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        transition:
          background-color 0.6s var(--g-out),
          box-shadow 0.6s var(--g-out);
      }
      .digits {
        font-size: var(--fs);
        font-weight: 700;
        line-height: 1;
        letter-spacing: -0.03em;
        font-variant-numeric: tabular-nums;
      }
      .name {
        font-size: max(11px, calc(var(--fs) * 0.26));
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--g-ink2);
      }
      /* The moment came: every tile takes the accent, one after the other. */
      .row.ended .unit {
        background-color: var(--g-a-soft);
        box-shadow:
          inset 0 0 0 1px color-mix(in oklab, var(--g-a) 45%, transparent),
          0 10px 24px -14px var(--g-a-glow);
        animation: land 0.7s var(--g-spring) both;
        animation-delay: calc(var(--nd-i, 0) * 70ms);
      }
      .row.ended .digits {
        color: var(--g-a-text);
      }
      @keyframes land {
        40% {
          transform: scale(1.06);
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const visible = useVisible(root);
    const end = endOf(props.until);
    const [now, setNow] = useState(() => Date.now());

    // The clock is read at every tick, so a tick that comes late (a busy page, a background tab)
    // never puts the timer behind; off screen it only wakes at the end.
    useEffect(() => {
      if (end === undefined) return;
      setNow(Date.now());
      let timer: ReturnType<typeof setTimeout>;
      if (!visible) {
        const wait = end - Date.now();
        if (wait <= 0 || wait > LONGEST_WAIT_MS) return;
        timer = setTimeout(() => {
          setNow(Date.now());
        }, wait);
        return () => {
          clearTimeout(timer);
        };
      }
      const tick = () => {
        const at = Date.now();
        setNow(at);
        if (at < end) timer = setTimeout(tick, nextTick(end, at));
      };
      timer = setTimeout(tick, nextTick(end, Date.now()));
      return () => {
        clearTimeout(timer);
      };
    }, [end, visible]);

    const shown = end === undefined ? undefined : leftUntil(end, now);
    // The days tile is decided when the moment is set, so it never vanishes on the way.
    const withDays = useMemo(() => end !== undefined && leftUntil(end, Date.now()).days > 0, [end]);
    // `end` is emitted when the moment comes on the page, not for a moment already past.
    const ending = useRef(false);
    useEffect(() => {
      ending.current = end !== undefined && !leftUntil(end, Date.now()).ended;
    }, [end]);
    useEffect(() => {
      if (shown?.ended !== true || !ending.current) return;
      ending.current = false;
      emit("end", {});
    }, [shown?.ended]);

    // Without a moment the tiles stand at zero, and nothing counts.
    const left = shown ?? { days: 0, hours: 0, minutes: 0, seconds: 0, ended: false };
    const units: readonly Unit[] = withDays ? UNITS : UNITS.slice(1);
    const name = (unit: Unit) => t(unit, { count: left[unit] });
    const words = units
      .filter((unit) => unit !== "seconds" && (left[unit] > 0 || unit === "minutes"))
      .map((unit) => `${new Intl.NumberFormat(locale).format(left[unit])} ${name(unit)}`)
      .join(", ");

    return (
      <div class={rootClass(props.theme, seen)} ref={root}>
        <div role="timer" aria-label={left.ended ? t("ended") : t("left", { time: words })}>
          <ul
            class={cx("row", "nd-rise", props.size !== "md" && props.size, left.ended && "ended")}
            aria-hidden="true"
          >
            {units.map((unit, index) => (
              <li class="unit" part={part("unit")} key={unit} style={{ "--nd-i": String(index) }}>
                <span class="digits" part={part("digits")}>
                  <Roll text={String(left[unit]).padStart(2, "0")} />
                </span>
                <span class="name">{name(unit)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  },
});
