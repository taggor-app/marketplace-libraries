/**
 * Modal dialog (`nd-modal-dialog`): a window over the page, for a question or a short task.
 *
 * - a native `<dialog>` opened as a modal: the browser draws it in the top layer, keeps the focus
 *   inside, makes the rest of the page inert and closes it on Escape; the focus returns to what
 *   opened it;
 * - it springs in over a backdrop that blurs the page;
 * - the page opens and closes it with the `open()` and `close()` methods, or the component draws
 *   its own button with `trigger`, so a page without scripts can use it too;
 * - `heading` and `text` for a plain question, the default slot for any content, and up to two
 *   buttons (`confirm`, `cancel`); the `close` event says how it was closed;
 * - built from other Night Drive components: `nd-button` and `nd-icon-button`.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { Heading, levelProp } from "../../../shared/heading";
import { EXPORT_PARTS } from "../../../shared/parts";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";
import { sizeProp } from "../../../shared/sizes";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** How a dialog was closed. */
const REASONS = ["confirm", "cancel", "dismiss"] as const;
type Reason = (typeof REASONS)[number];

export default defineTaggorComponent({
  name: "nd-modal-dialog",
  tag: "nd-modal-dialog",
  title: "Modal dialog",
  description:
    "A window over the page for a question or a short task: it springs in over a blurred backdrop, keeps the focus inside and closes on Escape.",
  props: {
    trigger: prop.string({
      maxLength: 60,
      description:
        "Draws a button with this text that opens the dialog, for a page without scripts.",
    }),
    heading: prop.string({ maxLength: 120, description: "The dialog's heading." }),
    text: prop.string({ maxLength: 600, description: "A paragraph under the heading." }),
    confirm: prop.string({
      maxLength: 40,
      description: "The text of the main button; without it there is no main button.",
    }),
    cancel: prop.string({
      maxLength: 40,
      description: "The text of the second button; without it there is no second button.",
    }),
    size: sizeProp([300, 360, 460, 640, 820], "wide, at most"),
    persistent: prop.boolean({
      description:
        "Escape, the backdrop and the close control do not close the dialog: only its buttons or the page's close() do.",
    }),
    level: levelProp(2),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    close: {
      description:
        "The dialog closed: by its main button (confirm), its second button (cancel) or Escape, the backdrop and the close control (dismiss).",
      detail: {
        type: "object",
        fields: { reason: { type: "enum", values: [...REASONS] } },
        required: ["reason"],
      },
    },
    open: {
      description: "The dialog opened from its own button.",
      detail: { type: "object", fields: { open: { type: "boolean" } }, required: ["open"] },
    },
  },
  methods: {
    open: { description: "Opens the dialog." },
    close: { description: "Closes the dialog, without a close event." },
  },
  slots: {
    default: { description: "The content of the dialog, under the heading and the text." },
  },
  parts: {
    trigger: { description: "The button that opens the dialog." },
    dialog: { description: "The window." },
    heading: { description: "The heading." },
    actions: { description: "The row of buttons." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-block"),
    css`
      .box {
        --w: 460px;
        width: min(var(--w), calc(100vw - 32px));
        max-height: min(680px, calc(100dvh - 32px));
        padding: 0;
        overflow: hidden;
        color: var(--g-ink);
        background-color: light-dark(#ffffff, #26231f);
        border: 0;
        border-radius: var(--g-r);
        box-shadow:
          inset 0 0 0 1px var(--g-line),
          0 40px 80px -30px color-mix(in oklab, #000000 60%, transparent);
      }
      .box.xs {
        --w: 300px;
      }
      .box.sm {
        --w: 360px;
      }
      .box.lg {
        --w: 640px;
      }
      .box.xl {
        --w: 820px;
      }
      .box[open] {
        display: flex;
        flex-direction: column;
        animation: in 0.55s var(--g-spring);
      }
      .box::backdrop {
        background-color: color-mix(in oklab, #0d0b08 52%, transparent);
        backdrop-filter: blur(6px);
        animation: veil 0.3s linear;
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(18px) scale(0.94);
        }
      }
      @keyframes veil {
        from {
          opacity: 0;
        }
      }
      .head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 22px 22px 0;
      }
      .h {
        margin: 0;
        font-size: 20px;
        font-weight: 650;
        line-height: 1.25;
        letter-spacing: -0.02em;
        text-wrap: balance;
      }
      .x {
        flex: none;
        margin-block: -6px 0;
        margin-inline: 0 -8px;
      }
      .body {
        display: grid;
        gap: 12px;
        padding: 10px 22px 22px;
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      .body:focus-visible {
        outline: none;
      }
      .text {
        margin: 0;
        font-size: 15px;
        line-height: 1.55;
        color: var(--g-ink2);
        text-wrap: pretty;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 10px;
        padding: 14px 22px 22px;
        box-shadow: 0 -1px 0 var(--g-line);
      }
      @media (max-width: 420px) {
        .actions {
          flex-direction: column-reverse;
          align-items: stretch;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit, handle } = context;
    const box = useRef<HTMLDialogElement>(null);
    const [open, setOpen] = useState(false);

    const heading = givenText(props.heading);
    const text = givenText(props.text);
    const confirm = givenText(props.confirm);
    const cancel = givenText(props.cancel);
    const trigger = givenText(props.trigger);

    useEffect(() => {
      const dialog = box.current;
      if (dialog === null || dialog.open === open) return;
      if (!open) dialog.close();
      else if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }, [open]);

    handle({
      open: () => {
        setOpen(true);
      },
      close: () => {
        setOpen(false);
      },
    });

    /** The visitor closed the dialog: the page hears how. */
    const close = (reason: Reason) => {
      if (!open) return;
      setOpen(false);
      emit("close", { reason });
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
          class={cx("box", props.size !== "md" && props.size)}
          part={part("dialog")}
          ref={box}
          aria-labelledby={heading === undefined ? undefined : "heading"}
          aria-describedby={text === undefined ? undefined : "text"}
          onCancel={(event) => {
            // Escape: the dialog closes through the component, so the page hears of it.
            event.preventDefault();
            if (!props.persistent) close("dismiss");
          }}
          onClick={(event) => {
            // A press on the dialog element itself is a press on its backdrop.
            if (event.target === box.current && !props.persistent) close("dismiss");
          }}
        >
          <div class="head">
            {heading === undefined ? (
              <span />
            ) : (
              <Heading level={props.level} class="h" id="heading" part={part("heading")}>
                {heading}
              </Heading>
            )}
            {props.persistent ? null : (
              <nd-icon-button
                exportparts={EXPORT_PARTS["nd-icon-button"]}
                class="x"
                size="sm"
                icon="close"
                label={t("close")}
                locale={locale}
                {...on("nd-icon-button:press", () => {
                  close("dismiss");
                })}
              >
                {t("close")}
              </nd-icon-button>
            )}
          </div>
          <div class="body" tabIndex={-1}>
            {text === undefined ? null : (
              <p class="text" id="text">
                {text}
              </p>
            )}
            <slot />
          </div>
          {confirm === undefined && cancel === undefined ? null : (
            <div class="actions" part={part("actions")}>
              {cancel === undefined ? null : (
                <nd-button
                  exportparts={EXPORT_PARTS["nd-button"]}
                  variant="outline"
                  icon="none"
                  label={cancel}
                  locale={locale}
                  {...on("nd-button:press", () => {
                    close("cancel");
                  })}
                >
                  {cancel}
                </nd-button>
              )}
              {confirm === undefined ? null : (
                <nd-button
                  exportparts={EXPORT_PARTS["nd-button"]}
                  icon="none"
                  label={confirm}
                  locale={locale}
                  {...on("nd-button:press", () => {
                    close("confirm");
                  })}
                >
                  {confirm}
                </nd-button>
              )}
            </div>
          )}
        </dialog>
      </div>
    );
  },
});
