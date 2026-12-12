/**
 * Inline signup (`nd-signup-inline`): an e-mail field and a button in one pill, stored in the
 * site's `subscribers` collection. On submit the button folds into a spinner and then a check that
 * draws itself, while the field turns into a short confirmation line.
 *
 * - a hidden honeypot field against bots, and the address never goes into an event, a tracked
 *   interaction or a log (the `submit` event has no detail, the tracked one a boolean);
 * - inline validation announced as an alert, the button's states announced in a polite live
 *   region;
 * - built from other Night Drive components: the button is an `nd-button` that submits the form.
 *
 * Sending the newsletter is the site's own work with the exported rows: the confirmation only
 * says the address is on the list.
 */
import { defineTaggorComponent, useTaggorData, useTrack } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { busyLeft } from "../../../shared/submit";
import { looksLikeEmail } from "../../../shared/text";
import { Honeypot, honeypotOf, honeypotStyles } from "../../../shared/honeypot";
import { foldStyles, surfaceStyles } from "../../../shared/surfaces";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** What the pill shows: the field, the spinner or the confirmation. */
type Phase = "idle" | "busy" | "done";

export default defineTaggorComponent({
  name: "nd-signup-inline",
  tag: "nd-signup-inline",
  title: "Inline signup",
  description:
    "An e-mail field and a button in one pill: on submit the button folds into a spinner and a check and the field becomes a confirmation line.",
  props: {
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    submit: {
      description: "The signup was accepted by Taggor.",
      detail: { type: "object", fields: {} },
    },
  },
  data: {
    collections: {
      subscribers: {
        description: "One row per signup.",
        fields: { email: { type: "string", format: "email" } },
        required: ["email"],
      },
    },
    track: { signup: { props: { ok: { type: "boolean" } } } },
  },
  parts: {
    field: { description: "The pill that holds the e-mail field and the button." },
    button: { description: "The button." },
    status: { description: "The confirmation line." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    foldStyles,
    honeypotStyles,
    css`
      .root {
        display: grid;
        gap: 10px;
        width: 100%;
        max-width: 472px;
        margin-inline: auto;
        padding: 6px 6px 14px;
        container-type: inline-size;
      }
      .pill {
        position: relative;
        display: flex;
        align-items: center;
        gap: 10px;
        height: 56px;
        padding: 5px 5px 5px 18px;
        border-radius: 999px;
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        transition:
          box-shadow 0.25s linear,
          background-color 0.35s linear;
      }
      .pill:hover {
        box-shadow: inset 0 0 0 1px var(--g-ink3);
      }
      .pill:has(.input:focus-visible) {
        background-color: transparent;
        box-shadow:
          inset 0 0 0 2px var(--g-a-text),
          0 0 0 4px var(--g-a-soft);
      }
      .root .pill.bad {
        box-shadow:
          inset 0 0 0 2px var(--g-bad),
          0 0 0 4px color-mix(in oklab, var(--g-bad) 14%, transparent);
        animation: shake 0.4s var(--g-out);
      }
      .icon {
        flex: none;
        width: 20px;
        height: 20px;
        fill: none;
        stroke: var(--g-ink3);
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
        transition: stroke 0.3s linear;
      }
      .pill:has(.input:focus-visible) .icon {
        stroke: var(--g-a-text);
      }
      .input {
        flex: 1;
        min-width: 0;
        height: 100%;
        padding: 0;
        font: inherit;
        font-size: 15.5px;
        color: var(--g-ink);
        background-color: transparent;
        border: 0;
        outline: none;
        transition:
          opacity 0.25s linear,
          transform 0.5s var(--g-out),
          visibility 0s;
      }
      /* The pill shows the focus ring of the field inside it. */
      .root .input:focus-visible {
        outline: none;
      }
      .input::placeholder {
        color: var(--g-ink3);
      }
      .ok {
        position: absolute;
        inset-inline: 48px 60px;
        overflow: hidden;
        font-size: 15px;
        font-weight: 600;
        white-space: nowrap;
        text-overflow: ellipsis;
        color: var(--g-ink);
        opacity: 0;
        visibility: hidden;
        transform: translateY(10px);
        transition:
          opacity 0.3s linear,
          transform 0.6s var(--g-spring),
          visibility 0s 0.3s;
      }
      .root.done .pill {
        background-color: var(--g-a-soft);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-a) 40%, transparent);
      }
      .root.done .icon {
        stroke: var(--g-a-text);
      }
      .root.done .input {
        opacity: 0;
        visibility: hidden;
        transform: translateY(-10px);
        transition:
          opacity 0.25s linear,
          transform 0.5s var(--g-out),
          visibility 0s 0.25s;
      }
      .root.done .ok {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
        transition-delay: 0.15s, 0.15s, 0s;
      }
      .nd-fold > div {
        display: grid;
        gap: 6px;
        padding: 2px 18px;
      }
      /* The honeypot: out of sight and of the tab order; only a bot fills it. */
      .pill,
      .nd-fold {
        transition-property:
          opacity, transform, box-shadow, background-color, grid-template-rows, visibility;
      }
      .nd-wait .pill {
        opacity: 0;
        transform: translateY(14px) scale(0.97);
      }
      .nd-wait .nd-fold {
        opacity: 0;
      }
      @keyframes shake {
        0%,
        100% {
          transform: translateX(0);
        }
        25% {
          transform: translateX(-5px);
        }
        60% {
          transform: translateX(4px);
        }
        85% {
          transform: translateX(-2px);
        }
      }
      @container (max-width: 310px) {
        .icon {
          display: none;
        }
        .pill {
          padding-inline-start: 16px;
        }
        .ok {
          inset-inline-start: 16px;
          font-size: 14px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const subscribers = useTaggorData(context, "subscribers");
    const track = useTrack(context);
    const { part, emit } = context;
    const root = useRef<HTMLFormElement>(null);
    const seen = useSeen(root);
    const [phase, setPhase] = useState<Phase>("idle");
    const [invalid, setInvalid] = useState(false);
    // When Taggor accepted the signup, kept until the spinner has shown long enough.
    const [acceptedAt, setAcceptedAt] = useState<number | undefined>(undefined);
    const startedAt = useRef(0);
    // A double click gets the same promise back from submit: handle its outcome only once.
    const pending = useRef<Promise<unknown> | undefined>(undefined);

    useEffect(() => {
      if (phase !== "busy" || acceptedAt === undefined) return;
      const timer = setTimeout(
        () => {
          setPhase("done");
        },
        busyLeft(startedAt.current, acceptedAt),
      );
      return () => {
        clearTimeout(timer);
      };
    }, [phase, acceptedAt]);

    const onSubmit = (event: Event) => {
      event.preventDefault();
      if (phase !== "idle") return;
      const form = event.currentTarget as HTMLFormElement;
      const field = form.elements.namedItem("email") as HTMLInputElement;
      const email = field.value.trim();
      if (!looksLikeEmail(email)) {
        setInvalid(true);
        field.focus();
        return;
      }
      setInvalid(false);
      const submission = subscribers.submit({ email }, { honeypot: honeypotOf(form) });
      if (submission === pending.current) return;
      pending.current = submission;
      startedAt.current = Date.now();
      setPhase("busy");
      void submission.then((outcome) => {
        track("signup", { ok: outcome.ok });
        if (!outcome.ok) {
          setPhase("idle");
          return;
        }
        setAcceptedAt(Date.now());
        emit("submit", {});
      });
    };

    const fieldError = invalid ? t("invalid") : subscribers.fieldErrors["email"];
    const refusal = subscribers.status === "error" ? subscribers.error?.message : undefined;
    const formError = fieldError === undefined ? refusal : undefined;

    return (
      <form
        class={rootClass(props.theme, seen, "root", phase !== "idle" && phase)}
        ref={root}
        noValidate
        onSubmit={onSubmit}
      >
        <div class={cx("pill", fieldError !== undefined && "bad")} part={part("field")}>
          <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
            <rect x="2.5" y="4.5" width="15" height="11" rx="3" />
            <path d="M3.5 6.5l6.5 4.6 6.5-4.6" />
          </svg>
          <label class="nd-sr" for="email">
            {t("email")}
          </label>
          <input
            class="input"
            id="email"
            name="email"
            type="email"
            required
            autocomplete="email"
            placeholder={t("placeholder")}
            aria-invalid={fieldError === undefined ? undefined : "true"}
            aria-describedby={fieldError === undefined ? undefined : "error"}
            onInput={() => {
              if (invalid) setInvalid(false);
            }}
            onKeyDown={(event) => {
              // The form has no native submit button, so Enter does not submit it by itself.
              if (event.key === "Enter") root.current?.requestSubmit();
            }}
          />
          <span class="ok" part={part("status")} aria-hidden="true">
            {t("done")}
          </span>
          <nd-button
            exportparts={EXPORT_PARTS["nd-button"]}
            part={part("button")}
            submit
            icon="none"
            label={t("cta")}
            state={phase}
            locale={locale}
          >
            {t("cta")}
          </nd-button>
        </div>
        <div class={cx("nd-fold", phase === "done" && "shut")}>
          <div>
            <Honeypot />
            {fieldError === undefined ? null : (
              <p class="nd-error" id="error" role="alert">
                {fieldError}
              </p>
            )}
            {formError === undefined ? null : (
              <p class="nd-error" role="alert">
                {formError}
              </p>
            )}
          </div>
        </div>
        {/* The button announces the work; the confirmation is the component's own to say. */}
        <span class="nd-sr" role="status">
          {phase === "done" ? t("done") : ""}
        </span>
      </form>
    );
  },
});
