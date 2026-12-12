/**
 * Toast stack (`nd-toast-stack`): notifications that pile up in a corner or at the middle of an
 * edge of the screen (`position`), above everything on the page (the browser's top layer).
 *
 * - a toast that springs in while the older ones step back, scaled and offset, as a depth stack
 *   that fans out when the pointer or the focus is on it; the stage is only as tall as what is
 *   up, and grows and shrinks with the spring;
 * - an icon per kind (success, info, warning), a thin line that drains with the toast's time, a
 *   close button and a sideways swipe that throws the toast away;
 * - time that stops while the pointer or the focus is on the stack, so nobody loses a message
 *   while reading it;
 * - a polite live region, so a screen reader hears each toast, and Escape to dismiss the front
 *   one;
 * - the page raises a toast with the `show()` method: `el.show({ kind, heading, text })`;
 * - built from other Night Drive components: `nd-icon-button` (the close control of each toast).
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { textsProp, useTexts } from "../../../shared/wording";
import { setShown } from "../../../shared/popup";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { depths, dismissed, KINDS, raised, REASONS, swipeSide } from "./stack";
import type { Kind, Message, Reason, Toast } from "./stack";

/** How long a leaving toast stays in the list for its exit to play, in ms. */
const EXIT_MS = 380;

/** Where the toasts pile up: the edge, then the place along it (start and end follow the reading direction). */
const POSITIONS = [
  "bottom-end",
  "bottom-center",
  "bottom-start",
  "top-end",
  "top-center",
  "top-start",
] as const;

/** The icon of each kind, on a 20 by 20 grid. */
const ICONS: Readonly<Record<Kind, string>> = {
  success: "M5.5 10.4l3 3 6-6.6",
  info: "M10 9v5M10 6v.2",
  warning: "M10 6v5M10 13.8v.2",
};

/**
 * One toast: owns its clock and its drag.
 *
 * @param props - `toast`: what to show; `depth`: its place in the stack (0 is the front);
 * `duration`: its time in ms (0 keeps it until dismissed); `hold`: whether time stands still;
 * `closeLabel`: the accessible name of the close button; `locale`: the language its close button
 * speaks; `onLeave`: called when the toast should
 * leave, with the reason and, for a swipe, the side.
 * @returns The list item.
 */
const ToastItem = ({
  toast,
  depth,
  duration,
  hold,
  closeLabel,
  locale,
  partOf,
  onLeave,
}: {
  toast: Toast;
  depth: number;
  duration: number;
  hold: boolean;
  closeLabel: string;
  locale: string;
  partOf: (name: "toast" | "close") => string;
  onLeave: (reason: Reason, side?: -1 | 1) => void;
}) => {
  const left = useRef(duration);
  const drag = useRef<{ x: number; id: number } | undefined>(undefined);
  const leaving = toast.leaving !== undefined;

  useEffect(() => {
    if (hold || leaving || duration <= 0) return;
    const began = Date.now();
    const timer = setTimeout(() => {
      onLeave("timeout");
    }, left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(0, left.current - (Date.now() - began));
    };
    // `onLeave` is a new function on every render; the clock only restarts when time stops or runs.
  }, [hold, leaving, duration]);

  const shift = (card: HTMLElement, dx: number) => {
    card.style.setProperty("--x", `${String(Math.round(dx))}px`);
  };

  return (
    <li
      class={cx("slot", depth === 0 && "front", leaving && "out")}
      style={{ "--d": String(depth), "--side": String(toast.side ?? 0) }}
      data-key={toast.key}
      aria-hidden={leaving ? "true" : undefined}
    >
      <div
        class={cx("toast", `k-${toast.kind}`)}
        part={partOf("toast")}
        onPointerDown={(event) => {
          if (leaving || (event.pointerType === "mouse" && event.button !== 0)) return;
          if ((event.target as Element).closest("nd-icon-button") !== null) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.classList.add("drag");
          drag.current = { x: event.clientX, id: event.pointerId };
        }}
        onPointerMove={(event) => {
          if (drag.current?.id !== event.pointerId) return;
          shift(event.currentTarget, event.clientX - drag.current.x);
        }}
        onPointerUp={(event) => {
          if (drag.current?.id !== event.pointerId) return;
          const side = swipeSide(event.clientX - drag.current.x, event.currentTarget.offsetWidth);
          drag.current = undefined;
          event.currentTarget.classList.remove("drag");
          if (side === 0) shift(event.currentTarget, 0);
          else onLeave("swipe", side);
        }}
        onPointerCancel={(event) => {
          drag.current = undefined;
          event.currentTarget.classList.remove("drag");
          shift(event.currentTarget, 0);
        }}
      >
        <span class="icon" aria-hidden="true">
          <svg viewBox="0 0 20 20">
            <path d={ICONS[toast.kind]} pathLength={20} />
          </svg>
        </span>
        <div class="body">
          <p class="title">{toast.heading}</p>
          {toast.text === undefined ? null : <p class="text">{toast.text}</p>}
        </div>
        <nd-icon-button
          exportparts={EXPORT_PARTS["nd-icon-button"]}
          class="close"
          part={partOf("close")}
          size="sm"
          icon="close"
          label={closeLabel}
          disabled={leaving}
          locale={locale}
          {...on("nd-icon-button:press", () => {
            onLeave("close");
          })}
        >
          {closeLabel}
        </nd-icon-button>
        {duration > 0 ? (
          <span
            class="time"
            aria-hidden="true"
            style={{ animationDuration: `${String(duration)}ms` }}
          />
        ) : null}
      </div>
    </li>
  );
};

export default defineTaggorComponent({
  name: "nd-toast-stack",
  tag: "nd-toast-stack",
  title: "Toast stack",
  description:
    "Notifications the page raises with show(): they spring in and pile up as a depth stack at an edge of the screen, with a draining time line, a close button and swipe to dismiss.",
  props: {
    duration: prop.number({
      min: 0,
      max: 60000,
      integer: true,
      default: 5000,
      description: "How long a toast stays, in milliseconds; 0 keeps it until it is dismissed.",
    }),
    max: prop.number({
      min: 1,
      max: 5,
      integer: true,
      default: 3,
      description: "How many toasts may be up at once; the oldest leaves for a new one.",
    }),
    position: prop.enum({
      values: [...POSITIONS],
      default: "bottom-end",
      description:
        "Where the toasts pile up on the screen: at the top or the bottom, at the start, the center or the end (start and end follow the reading direction).",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  methods: {
    show: {
      description:
        "Raises a toast, in the site's language: its kind, a heading and an optional text.",
      args: {
        kind: { type: "enum", values: [...KINDS] },
        heading: { type: "string", minLength: 1, maxLength: 60 },
        text: { type: "string", maxLength: 120 },
      },
      required: ["kind", "heading"],
    },
  },
  events: {
    dismiss: {
      description: "A toast left.",
      detail: {
        type: "object",
        fields: {
          kind: { type: "enum", values: [...KINDS] },
          reason: { type: "enum", values: [...REASONS] },
        },
        required: ["kind", "reason"],
      },
    },
  },
  parts: {
    stage: { description: "The area the toasts live in." },
    toast: { description: "Each toast." },
    close: { description: "The close button of a toast." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        --h: 68px;
        --n: 0;
        /* 1: the newest toast at the top, the older ones peeking below; -1: the other way up. */
        --dir: 1;
      }
      .root.at-bottom {
        --dir: -1;
      }
      /* The stage floats over the page at its edge, only as tall as the pile (or the fan while it is
         open), and lets the page be clicked around the toasts. */
      .stage {
        position: fixed;
        inset: auto;
        width: min(380px, calc(100vw - 32px));
        height: calc(var(--h) + max(0, var(--n) - 1) * 12px);
        margin: 0;
        padding: 0;
        overflow: visible;
        color: inherit;
        background: transparent;
        border: 0;
        pointer-events: none;
        transition: height 0.6s var(--g-spring);
      }
      .stage.fan {
        height: calc(var(--n) * (var(--h) + 8px) - 8px);
      }
      .root.at-top .stage {
        top: 16px;
      }
      .root.at-bottom .stage {
        bottom: 16px;
      }
      .root.to-start .stage {
        inset-inline-start: 16px;
      }
      .root.to-end .stage {
        inset-inline-end: 16px;
      }
      .root.to-center .stage {
        inset-inline: 0;
        margin-inline: auto;
      }
      .list {
        position: absolute;
        inset: 0;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .slot {
        --d: 0;
        --side: 0;
        position: absolute;
        inset: 0 0 auto 0;
        height: var(--h);
        z-index: calc(10 - var(--d));
        pointer-events: auto;
        transform-origin: 50% 100%;
        transform: translateY(calc(var(--d) * 12px * var(--dir))) scale(calc(1 - var(--d) * 0.06));
        transition:
          transform 0.6s var(--g-spring),
          opacity 0.3s linear;
      }
      .root.at-bottom .slot {
        inset: auto 0 0 0;
        transform-origin: 50% 0;
      }
      .stage.fan .slot {
        transform: translateY(calc(var(--d) * (var(--h) + 8px) * var(--dir)));
      }
      .slot.out {
        opacity: 0;
        pointer-events: none;
        transform: translateX(calc(var(--side) * 70%))
          translateY(calc((var(--d) * 12px - (1 - var(--side) * var(--side)) * 14px) * var(--dir)))
          scale(calc(0.94 - var(--d) * 0.06));
        transition:
          transform 0.38s var(--g-out),
          opacity 0.3s linear;
      }
      .toast {
        --x: 0px;
        --c: var(--g-a-text);
        position: relative;
        display: grid;
        grid-template-columns: 34px 1fr 36px;
        align-items: center;
        gap: 12px;
        height: 100%;
        padding: 0;
        padding-inline: 14px 8px;
        overflow: hidden;
        border-radius: var(--g-r2);
        background-color: var(--g-raise);
        box-shadow:
          inset 0 0 0 1px var(--g-line),
          var(--g-shadow);
        transform: translateX(var(--x));
        transition: transform 0.5s var(--g-spring);
        animation: in 0.7s var(--g-spring) both;
        touch-action: pan-y;
        user-select: none;
        cursor: grab;
      }
      .toast.drag {
        transition: none;
        cursor: grabbing;
      }
      .toast.k-success {
        --c: var(--g-good);
      }
      .toast.k-warning {
        --c: var(--g-warn);
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(calc(-70% * var(--dir))) scale(0.86);
        }
      }
      .icon {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        color: var(--c);
        background-color: color-mix(in oklab, var(--c) 15%, transparent);
      }
      .icon svg {
        width: 20px;
        height: 20px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .icon path {
        stroke-dasharray: 20;
        animation: draw 0.6s 0.25s var(--g-out) both;
      }
      @keyframes draw {
        from {
          stroke-dashoffset: 20;
        }
        to {
          stroke-dashoffset: 0;
        }
      }
      .body {
        display: grid;
        gap: 1px;
        min-width: 0;
        transition: opacity 0.25s linear;
      }
      .slot:not(.front) .body,
      .slot:not(.front) .close {
        opacity: 0;
      }
      .stage.fan .slot .body,
      .stage.fan .slot .close {
        opacity: 1;
      }
      .title {
        margin: 0;
        overflow: hidden;
        font-size: 14px;
        font-weight: 650;
        letter-spacing: -0.005em;
        line-height: 1.35;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .text {
        margin: 0;
        overflow: hidden;
        font-size: 13px;
        line-height: 1.35;
        white-space: nowrap;
        text-overflow: ellipsis;
        color: var(--g-ink2);
      }
      .close {
        flex: none;
        transition: opacity 0.25s linear;
      }
      .time {
        position: absolute;
        inset: auto 0 0 0;
        height: 2.5px;
        background-color: var(--c);
        opacity: 0.75;
        transform-origin: 0 50%;
        transition: opacity 0.25s linear;
        animation: drain 5s linear both;
      }
      /* A toast behind the front one shows only its edge: its time line would read as a stray stripe. */
      .slot:not(.front) .time {
        opacity: 0;
      }
      .stage.fan .slot .time {
        opacity: 0.75;
      }
      .stage.hold .time,
      .slot.out .time {
        animation-play-state: paused;
      }
      @keyframes drain {
        from {
          transform: scaleX(1);
        }
        to {
          transform: scaleX(0);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .time {
          display: none;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit, handle } = context;
    const root = useRef<HTMLDivElement>(null);
    const layer = useRef<HTMLElement>(null);
    // The stage is a popover the browser keeps in its top layer for as long as the stack lives, so
    // nothing on the page covers the toasts and no ancestor clips them.
    useEffect(() => {
      const box = layer.current;
      if (box === null) return;
      setShown(box, true);
      return () => {
        setShown(box, false);
      };
    }, []);
    const [toasts, setToasts] = useState<readonly Toast[]>([]);
    const [over, setOver] = useState(false);
    const [focused, setFocused] = useState(false);
    const stack = useRef<readonly Toast[]>([]);
    const serial = useRef(0);
    const exits = useRef(new Set<ReturnType<typeof setTimeout>>());

    /** Replaces the stack: the ref is what the next change in the same tick starts from. */
    const commit = (next: readonly Toast[]) => {
      stack.current = next;
      setToasts(next);
    };
    /** Drops a leaving toast from the list once its exit has played. */
    const sweep = (key: number) => {
      const timer = setTimeout(() => {
        exits.current.delete(timer);
        commit(stack.current.filter((toast) => toast.key !== key));
      }, EXIT_MS);
      exits.current.add(timer);
    };
    const raise = (message: Message) => {
      serial.current += 1;
      const before = stack.current;
      const next = raised(before, { ...message, key: serial.current }, props.max);
      commit(next);
      for (const [at, other] of next.entries()) {
        if (other.leaving !== "overflow" || before[at - 1]?.leaving !== undefined) continue;
        sweep(other.key);
        emit("dismiss", { kind: other.kind, reason: "overflow" });
      }
    };
    const leave = (toast: Toast, reason: Reason, side?: -1 | 1) => {
      const next = dismissed(stack.current, toast.key, reason, side);
      if (next.every((other, at) => other === stack.current[at])) return;
      commit(next);
      sweep(toast.key);
      emit("dismiss", { kind: toast.kind, reason });
    };

    useEffect(() => {
      const pending = exits.current;
      return () => {
        for (const timer of pending) clearTimeout(timer);
      };
    }, []);

    handle({
      show: ({ kind, heading, text }) => {
        raise({ kind, heading, text });
      },
    });

    const depth = depths(toasts);
    const live = toasts.filter((toast) => toast.leaving === undefined);
    const hold = over || focused;
    const closeAndKeepFocus = (toast: Toast, reason: Reason, side?: -1 | 1) => {
      // The focused close button is about to go: hand the focus to the next toast, if any.
      const next = live.find((other) => other.key !== toast.key);
      const target =
        next === undefined
          ? undefined
          : root.current?.querySelector<HTMLElement>(`[data-key="${String(next.key)}"] .close`);
      if (reason === "close" && focused) target?.focus();
      leave(toast, reason, side);
    };

    return (
      <div
        class={rootClass(
          props.theme,
          true,
          "root",
          `at-${props.position.split("-")[0] ?? "bottom"}`,
          `to-${props.position.split("-")[1] ?? "end"}`,
        )}
        ref={root}
        style={{ "--n": String(live.length) }}
      >
        <section
          ref={layer}
          popover="manual"
          class={cx("stage", hold && live.length > 1 && "fan", hold && "hold")}
          part={part("stage")}
          aria-label={t("region")}
          onKeyDown={(event) => {
            const front = live[0];
            if (event.key !== "Escape" || front === undefined) return;
            event.preventDefault();
            closeAndKeepFocus(front, "close");
          }}
        >
          <ol
            class="list"
            aria-live="polite"
            aria-relevant="additions"
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setOver(true);
            }}
            onPointerLeave={() => {
              setOver(false);
            }}
            onFocusIn={() => {
              setFocused(true);
            }}
            onFocusOut={() => {
              setFocused(false);
            }}
          >
            {toasts.map((toast, at) => (
              <ToastItem
                key={toast.key}
                toast={toast}
                depth={depth[at] ?? 0}
                duration={props.duration}
                hold={hold}
                closeLabel={t("close", { title: toast.heading })}
                locale={locale}
                partOf={part}
                onLeave={(reason, side) => {
                  closeAndKeepFocus(toast, reason, side);
                }}
              />
            ))}
          </ol>
        </section>
      </div>
    );
  },
});
