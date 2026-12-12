/**
 * Side drawer (`nd-side-drawer`): a panel that slides over the page from one of its edges, for a
 * menu, filters, a cart or the details of an item.
 *
 * - a native `<dialog>` opened as a modal: the browser draws it in the top layer, keeps the focus
 *   inside, makes the rest of the page inert and closes it on Escape; the focus returns to what
 *   opened it;
 * - it slides in from the end, the start (both follow the reading direction) or the bottom,
 *   easing to a stop against that edge (never past it), over a backdrop that blurs the page, and slides back out when it closes;
 * - its head can be dragged toward the edge: past a third of the way it closes, short of it the
 *   panel springs back (the bottom sheet shows a grip for it);
 * - the page opens and closes it with the `open()` and `close()` methods, or the component draws
 *   its own button with `trigger`, so a page without scripts can use it too; the `close` event
 *   says how the visitor closed it;
 * - built from other Night Drive components: `nd-button` and `nd-icon-button`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { Heading, levelProp } from "../../../shared/heading";
import { prefersReducedMotion } from "../../../shared/motion";
import { EXPORT_PARTS } from "../../../shared/parts";
import { sizeProp } from "../../../shared/sizes";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { closesAt, pushBack, SIDES } from "./drawer";

/** How a drawer was closed: Escape, the backdrop or the close control, or a drag of its head. */
const REASONS = ["dismiss", "swipe"] as const;
type Reason = (typeof REASONS)[number];

/** How long the drawer takes to slide out before the dialog closes, in ms. */
const LEAVE_MS = 320;

export default defineTaggorComponent({
  name: "nd-side-drawer",
  tag: "nd-side-drawer",
  title: "Side drawer",
  description:
    "A panel that slides over the page from an edge, for a menu, filters or a cart: it slides in against its edge over a blurred backdrop, keeps the focus inside and closes on Escape or a drag.",
  props: {
    trigger: prop.string({
      maxLength: 60,
      description:
        "Draws a button with this text that opens the drawer, for a page without scripts.",
    }),
    heading: prop.string({ maxLength: 120, description: "The drawer's heading." }),
    side: prop.enum({
      values: [...SIDES],
      default: "end",
      description:
        "The edge it slides from: the end or the start of a line (they follow the reading direction), or the bottom.",
    }),
    size: sizeProp([280, 340, 400, 520, 680], "wide, at most (from the end or the start)"),
    level: levelProp(2),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    close: {
      description:
        "The drawer closed: by Escape, the backdrop or the close control (dismiss), or by a drag of its head (swipe).",
      detail: {
        type: "object",
        fields: { reason: { type: "enum", values: [...REASONS] } },
        required: ["reason"],
      },
    },
    open: {
      description: "The drawer opened from its own button.",
      detail: { type: "object", fields: { open: { type: "boolean" } }, required: ["open"] },
    },
  },
  methods: {
    open: { description: "Slides the drawer in." },
    close: { description: "Slides the drawer out, without a close event." },
  },
  slots: {
    default: { description: "The content of the drawer, under its heading." },
  },
  parts: {
    trigger: { description: "The button that opens the drawer." },
    drawer: { description: "The panel." },
    heading: { description: "The heading." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    css`
      /* The panel, pinned to its edge; --drag is how far its head is pulled back toward it. */
      .sheet {
        --w: 400px;
        --drag: 0px;
        position: fixed;
        inset: auto;
        width: min(var(--w), calc(100vw - 24px));
        max-width: none;
        height: 100dvh;
        max-height: none;
        margin: 0;
        padding: 0;
        overflow: hidden;
        color: var(--g-ink);
        background-color: light-dark(#ffffff, #26231f);
        border: 0;
        box-shadow:
          inset 0 0 0 1px var(--g-line),
          0 0 80px -20px color-mix(in oklab, #000000 55%, transparent);
        transform: var(--pull);
        /* No spring: one held to an edge would overshoot and leave a gap at that edge. */
        transition: transform 0.45s var(--g-out);
      }
      .sheet.xs {
        --w: 280px;
      }
      .sheet.sm {
        --w: 340px;
      }
      .sheet.lg {
        --w: 520px;
      }
      .sheet.xl {
        --w: 680px;
      }
      .sheet.end {
        --pull: translateX(calc(var(--drag) * var(--nd-dir)));
        --away: translateX(calc(100% * var(--nd-dir)));
        inset-block: 0;
        inset-inline-end: 0;
        border-start-start-radius: var(--g-r);
        border-end-start-radius: var(--g-r);
      }
      .sheet.start {
        --pull: translateX(calc(var(--drag) * -1 * var(--nd-dir)));
        --away: translateX(calc(-100% * var(--nd-dir)));
        inset-block: 0;
        inset-inline-start: 0;
        border-start-end-radius: var(--g-r);
        border-end-end-radius: var(--g-r);
      }
      .sheet.bottom {
        --pull: translateY(var(--drag));
        --away: translateY(100%);
        inset-inline: 0;
        inset-block-end: 0;
        width: min(720px, 100vw);
        height: auto;
        max-height: 88dvh;
        margin-inline: auto;
        border-start-start-radius: var(--g-r);
        border-start-end-radius: var(--g-r);
      }
      .sheet[open] {
        display: flex;
        flex-direction: column;
        animation: in 0.5s var(--g-out);
      }
      .sheet.dragging {
        transition: none;
      }
      .sheet.leaving {
        transform: var(--away);
        transition: transform 0.32s var(--g-out);
      }
      @keyframes in {
        from {
          transform: var(--away);
        }
      }
      .sheet::backdrop {
        background-color: color-mix(in oklab, #0d0b08 48%, transparent);
        backdrop-filter: blur(5px);
        animation: veil 0.3s linear;
        transition: opacity 0.32s linear;
      }
      .sheet.leaving::backdrop {
        opacity: 0;
      }
      @keyframes veil {
        from {
          opacity: 0;
        }
      }
      /* The head is what a drag holds: the page scrolls the body, never the head. */
      .grip {
        display: grid;
        flex: none;
        padding: 18px 18px 10px 22px;
        touch-action: none;
        cursor: grab;
      }
      .sheet.dragging .grip {
        cursor: grabbing;
      }
      .handle {
        justify-self: center;
        width: 40px;
        height: 4px;
        margin: -8px 0 12px;
        border-radius: 2px;
        background-color: var(--g-fill2);
      }
      .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 36px;
      }
      .h {
        margin: 0;
        font-size: 19px;
        font-weight: 650;
        line-height: 1.25;
        letter-spacing: -0.02em;
        text-wrap: balance;
      }
      .x {
        flex: none;
        margin-inline-end: -6px;
      }
      .body {
        flex: 1;
        display: grid;
        align-content: start;
        gap: 22px;
        padding: 6px 22px 24px;
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      .body:focus-visible {
        outline: none;
      }
      ::slotted(:first-child) {
        margin-top: 0;
      }
      ::slotted(:last-child) {
        margin-bottom: 0;
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit, handle } = context;
    const box = useRef<HTMLDialogElement>(null);
    const [open, setOpen] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [dragging, setDragging] = useState(false);
    const drag = useRef<{ x: number; y: number; id: number } | undefined>(undefined);

    const heading = givenText(props.heading);
    const trigger = givenText(props.trigger);

    // Opening shows the modal dialog at once; closing slides the panel out first.
    useEffect(() => {
      const dialog = box.current;
      if (dialog === null) return;
      if (open) {
        setLeaving(false);
        if (dialog.open) return;
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
        return;
      }
      if (!dialog.open) return;
      setLeaving(true);
      const timer = setTimeout(
        () => {
          dialog.close();
          dialog.style.setProperty("--drag", "0px");
          setLeaving(false);
        },
        prefersReducedMotion() ? 0 : LEAVE_MS,
      );
      return () => {
        clearTimeout(timer);
      };
    }, [open]);

    handle({
      open: () => {
        setOpen(true);
      },
      close: () => {
        setOpen(false);
      },
    });

    /** The visitor closed the drawer: it slides out and the page hears why. */
    const dismiss = (reason: Reason) => {
      if (!open) return;
      setOpen(false);
      emit("close", { reason });
    };

    /** How far the pointer pulls the panel toward its edge. */
    const pulled = (event: PointerEvent): number => {
      const start = drag.current;
      const dialog = box.current;
      if (start === undefined || dialog === null) return 0;
      const dir = getComputedStyle(dialog).direction === "rtl" ? -1 : 1;
      return pushBack(props.side, event.clientX - start.x, event.clientY - start.y, dir);
    };

    return (
      <div class={rootClass(props.theme, true)}>
        {trigger === undefined ? null : (
          <nd-button
            exportparts={EXPORT_PARTS["nd-button"]}
            part={part("trigger")}
            icon="none"
            label={trigger}
            locale={locale}
            {...on("nd-button:press", () => {
              if (open) return;
              setOpen(true);
              emit("open", { open: true });
            })}
          >
            {trigger}
          </nd-button>
        )}
        <dialog
          class={cx(
            "sheet",
            props.side,
            props.side !== "bottom" && props.size !== "md" && props.size,
            dragging && "dragging",
            leaving && "leaving",
          )}
          part={part("drawer")}
          ref={box}
          aria-labelledby={heading === undefined ? undefined : "heading"}
          onCancel={(event) => {
            // Escape: the drawer closes through the component, so the page hears of it.
            event.preventDefault();
            dismiss("dismiss");
          }}
          onClick={(event) => {
            // A press on the dialog element itself is a press on its backdrop.
            if (event.target === box.current) dismiss("dismiss");
          }}
        >
          <div
            class="grip"
            onPointerDown={(event) => {
              // The close control is a button of its own, not a hold of the panel.
              if ((event.target as HTMLElement).closest("nd-icon-button") !== null) return;
              drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
              event.currentTarget.setPointerCapture?.(event.pointerId);
              setDragging(true);
            }}
            onPointerMove={(event) => {
              if (drag.current?.id !== event.pointerId) return;
              box.current?.style.setProperty("--drag", `${String(Math.round(pulled(event)))}px`);
            }}
            onPointerUp={(event) => {
              if (drag.current?.id !== event.pointerId) return;
              const dialog = box.current;
              const size =
                dialog === null
                  ? 0
                  : props.side === "bottom"
                    ? dialog.offsetHeight
                    : dialog.offsetWidth;
              const shut = closesAt(pulled(event), size);
              drag.current = undefined;
              setDragging(false);
              if (shut) dismiss("swipe");
              else dialog?.style.setProperty("--drag", "0px");
            }}
            onPointerCancel={() => {
              drag.current = undefined;
              setDragging(false);
              box.current?.style.setProperty("--drag", "0px");
            }}
          >
            {props.side === "bottom" ? <span class="handle" aria-hidden="true" /> : null}
            <div class="head">
              {heading === undefined ? (
                <span />
              ) : (
                <Heading level={props.level} class="h" id="heading" part={part("heading")}>
                  {heading}
                </Heading>
              )}
              <nd-icon-button
                exportparts={EXPORT_PARTS["nd-icon-button"]}
                class="x"
                size="sm"
                icon="close"
                label={t("close")}
                locale={locale}
                {...on("nd-icon-button:press", () => {
                  dismiss("dismiss");
                })}
              >
                {t("close")}
              </nd-icon-button>
            </div>
          </div>
          <div class="body" tabIndex={-1}>
            <slot />
          </div>
        </dialog>
      </div>
    );
  },
});
