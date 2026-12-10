/**
 * Step form (`nd-step-form`): a form in steps, stored in the site's `requests` collection. The
 * page says what each step asks (`steps`): any number of fields per step, each a text, a long
 * text, an e-mail, a phone, a web address, a number, a date, one choice, several choices, a
 * select or a box to tick. The progress bar morphs between steps (the current segment stretches,
 * the others shrink), each step slides and fades in the direction of travel, answers are checked
 * before the form moves on, and the final state draws a check and shows a summary of the answers
 * the page marks with `summary`.
 *
 * - stored as a list of answers (the field's id, its label and what was answered), so the form
 *   keeps whatever the page asks; the answer to the first e-mail field is also stored on its
 *   own, so the site can reply;
 * - a hidden honeypot field against bots, and nothing the visitor typed goes into an event, a
 *   tracked interaction or a log: the `submit` event carries only what was picked from the
 *   page's own options, the tracked ones a boolean or a step number; the summary shows the
 *   visitor's own answers back on their screen only;
 * - a funnel: each step the visitor reaches for the first time is tracked (`step`, with its
 *   number and the count of steps), then whether the request went through (`request`);
 * - the page can start it over with `reset()` (back to the first step, every answer cleared),
 *   say for a form inside a dialog that opens again;
 * - keyboard and screen reader care: the focus moves to the heading of the step shown (which
 *   says "Step 2 of 3"), a refused answer gets the focus and its error is an alert, Enter in a
 *   field continues;
 * - built from other Night Drive components: `nd-text-field`, `nd-choice-group`,
 *   `nd-select-menu`, `nd-date-field`, `nd-check-box`, `nd-button` (back, continue and send) and
 *   `nd-success-panel` (the final state).
 */
import { defineTaggorComponent, prop, useTaggorData, useTrack } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { fieldValue } from "../../../shared/fields";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen } from "../../../shared/motion";
import { Roll, rollStyles } from "../../../shared/roll";
import { foldStyles, surfaceStyles } from "../../../shared/surfaces";
import { Honeypot, honeypotOf, honeypotStyles } from "../../../shared/honeypot";
import { givenText } from "../../../shared/text";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { emailOf, kindOf, KINDS, pickedOf, problemsOf, storedOf, textOf } from "./steps";
import type { Answers, Field, Problem, Step, Value } from "./steps";

/** The message of each problem. */
const PROBLEM_TEXT = {
  choose: "choose",
  tick: "tick",
  required: "required",
  email: "badEmail",
  url: "badUrl",
  tel: "badTel",
  number: "badNumber",
} as const;

/** The kinds the visitor types into: their answers live in the fields until the form reads them. */
const TYPED = ["text", "long", "email", "tel", "url", "number"] as const;
type Typed = (typeof TYPED)[number];

/** The most characters a typed field takes, by kind. */
const MAX_LENGTH: Record<Typed, number> = {
  text: 200,
  long: 2000,
  email: 254,
  tel: 40,
  url: 500,
  number: 40,
};

export default defineTaggorComponent({
  name: "nd-step-form",
  tag: "nd-step-form",
  title: "Step form",
  description:
    "A form in steps the page defines: the progress bar morphs, steps slide in the travel direction, answers are checked before moving on and a drawn check closes it.",
  props: {
    steps: prop.array({
      description:
        "The steps: a heading, an optional text, the fields and an optional note under them. A field has an id (its answer is stored under it), a label, a kind, required, a hint, summary (shown in the final summary) and, for choice, multiple and select, its options.",
      items: {
        type: "object",
        fields: {
          heading: { type: "string", minLength: 1, maxLength: 160 },
          text: { type: "string", maxLength: 300 },
          note: { type: "string", maxLength: 240 },
          fields: {
            type: "array",
            items: {
              type: "object",
              fields: {
                id: { type: "string", minLength: 1, maxLength: 40 },
                label: { type: "string", minLength: 1, maxLength: 120 },
                kind: { type: "enum", values: [...KINDS] },
                required: { type: "boolean" },
                hint: { type: "string", maxLength: 160 },
                summary: { type: "boolean" },
                options: {
                  type: "array",
                  items: { type: "string", minLength: 1, maxLength: 60 },
                  maxItems: 50,
                },
              },
              required: ["id", "label"],
            },
            minItems: 1,
            maxItems: 8,
          },
        },
        required: ["heading", "fields"],
      },
      minItems: 1,
      maxItems: 8,
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  methods: {
    reset: {
      description:
        "Starts the form over: back to the first step with every answer cleared, the summary gone. Emits nothing.",
    },
  },
  events: {
    step: {
      description: "The visitor moved to another step.",
      detail: {
        type: "object",
        fields: { step: { type: "number", integer: true, min: 1, max: 8 } },
        required: ["step"],
      },
    },
    submit: {
      description:
        "The form was accepted by Taggor. Carries only what the visitor picked from the page's own options (choices, selects, ticks), never what was typed.",
      detail: {
        type: "object",
        fields: {
          picked: {
            type: "array",
            maxItems: 64,
            items: {
              type: "object",
              fields: {
                id: { type: "string", maxLength: 40 },
                value: { type: "string", maxLength: 4000 },
              },
              required: ["id", "value"],
            },
          },
        },
        required: ["picked"],
      },
    },
  },
  data: {
    collections: {
      requests: {
        description: "One row per form sent.",
        fields: {
          answers: {
            type: "array",
            maxItems: 64,
            items: {
              type: "object",
              fields: {
                id: { type: "string", minLength: 1, maxLength: 40 },
                label: { type: "string", maxLength: 120 },
                value: { type: "string", maxLength: 4000 },
              },
              required: ["id", "value"],
            },
          },
          email: { type: "string", format: "email" },
        },
        required: ["answers"],
      },
    },
    track: {
      step: {
        props: {
          step: { type: "number", integer: true, min: 1, max: 8 },
          of: { type: "number", integer: true, min: 1, max: 8 },
        },
      },
      request: { props: { ok: { type: "boolean" } } },
    },
  },
  parts: {
    note: { description: "The note under the fields of a step." },
    progress: { description: "The progress bar." },
    step: { description: "Each step." },
    back: { description: "The back button." },
    button: { description: "The continue and send button." },
    done: { description: "The final state." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    foldStyles,
    honeypotStyles,
    rollStyles,
    css`
      .root {
        display: grid;
        gap: 18px;
        width: 100%;
        max-width: 480px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .top {
        display: grid;
        gap: 10px;
      }
      .count {
        display: flex;
        align-items: baseline;
        gap: 5px;
        margin: 0;
        font-size: 13px;
        font-weight: 600;
        color: var(--g-ink2);
      }
      .count b {
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        color: var(--g-a-text);
      }
      .bar {
        display: flex;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .bar li {
        flex: 1 1 0;
        height: 6px;
        border-radius: 999px;
        background-color: var(--g-fill2);
        transition:
          flex-grow 0.7s var(--g-spring),
          background-color 0.35s linear;
      }
      .bar li.past {
        background-color: color-mix(in oklab, var(--g-a) 48%, transparent);
      }
      .bar li.now {
        flex-grow: 3.2;
        background-color: var(--g-a);
        box-shadow: 0 3px 10px -3px var(--g-a-glow);
      }
      .root.sent .bar li {
        background-color: var(--g-a);
      }
      .nd-wait .bar li.now {
        flex-grow: 1;
      }
      /* The stage takes the height of the step shown (measured, \`--h\`), so a short step leaves no gap; the taller hidden steps overflow it unseen. */
      .stage {
        --h: auto;
        position: relative;
        display: grid;
        height: var(--h);
        transition:
          height 0.6s var(--g-spring),
          opacity 0.5s var(--g-out),
          transform 0.7s var(--g-spring);
      }
      .step {
        grid-area: 1 / 1;
        display: grid;
        /* One column no wider than the stage: a long answer cuts with an ellipsis instead. */
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        align-self: start;
        gap: 14px;
        min-width: 0;
        opacity: 0;
        visibility: hidden;
        transition:
          opacity 0.25s linear,
          transform 0.55s var(--g-out),
          visibility 0s 0.25s;
      }
      /* Only the step on screen takes room, so the stage fits it even before it is measured. */
      .step:not(.now) {
        position: absolute;
        inset: 0 0 auto;
      }
      .step.before {
        transform: translateX(calc(-36px * var(--nd-dir)));
      }
      .step.after {
        transform: translateX(calc(36px * var(--nd-dir)));
      }
      .step.now {
        opacity: 1;
        visibility: visible;
        transition:
          opacity 0.35s 0.12s linear,
          transform 0.6s 0.06s var(--g-spring),
          visibility 0s;
      }
      .h {
        margin: 0;
        font-size: 20px;
        font-weight: 650;
        line-height: 1.25;
        letter-spacing: -0.02em;
        text-wrap: balance;
      }
      .h:focus-visible {
        outline: none;
      }
      .group {
        display: grid;
        gap: 8px;
      }
      .lead {
        margin: -6px 0 0;
        font-size: 15px;
        line-height: 1.5;
        color: var(--g-ink2);
        text-wrap: pretty;
      }
      .note {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.5;
        color: var(--g-ink2);
      }
      .err {
        display: flex;
        align-items: center;
        gap: 6px;
        animation: in 0.35s var(--g-out);
      }
      .err::before {
        content: "";
        flex: none;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: currentColor;
      }
      .nd-fold > div {
        padding: 4px;
        margin: -4px;
      }
      .nav {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .back {
        transition:
          opacity 0.3s linear,
          visibility 0s 0s;
      }
      .back.gone {
        opacity: 0;
        visibility: hidden;
        transition:
          opacity 0.3s linear,
          visibility 0s 0.3s;
      }
      .done {
        justify-items: center;
        gap: 6px;
        padding-block: 10px;
        text-align: center;
      }
      .sum {
        display: grid;
        gap: 0;
        width: 100%;
        margin: 12px 0 0;
        padding: 4px 14px;
        border-radius: var(--g-r2);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        text-align: start;
      }
      .sum div {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        padding: 9px 0;
        font-size: 14px;
        opacity: 0;
        transform: translateY(8px);
        transition:
          opacity 0.4s linear,
          transform 0.6s var(--g-spring);
      }
      .sum div + div {
        border-top: 1px solid var(--g-line);
      }
      .done.now .sum div {
        opacity: 1;
        transform: translateY(0);
        transition-delay: 1s;
      }
      .done.now .sum div + div {
        transition-delay: 1.1s;
      }
      .sum dt {
        color: var(--g-ink2);
      }
      .sum dt {
        flex: none;
      }
      .sum dd {
        min-width: 0;
        margin: 0;
        overflow: hidden;
        font-weight: 620;
        text-align: end;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(6px);
        }
      }
      @container (max-width: 350px) {
        .h {
          font-size: 16px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const requests = useTaggorData(context, "requests");
    const track = useTrack(context);
    const { part, emit, handle } = context;
    const root = useRef<HTMLFormElement>(null);
    const seen = useSeen(root);
    const [step, setStep] = useState(0);
    // What was picked (choices, selects, dates, ticks). What is typed stays in its field until
    // the form reads it.
    const [picked, setPicked] = useState<Answers>({});
    const [problems, setProblems] = useState<Partial<Record<string, Problem>>>({});
    // Counters that ask for the focus: after a move, on the step's heading; after a refused answer,
    // on the first field that has a problem.
    const [moves, setMoves] = useState(0);
    const [refusals, setRefusals] = useState(0);
    // A double click gets the same promise back from submit: handle its outcome only once.
    const pending = useRef<Promise<unknown> | undefined>(undefined);
    const [height, setHeight] = useState<number | undefined>(undefined);
    // Every answer as sent, for the summary: kept on screen, never in an event.
    const [sentAnswers, setSentAnswers] = useState<Answers>({});
    // The furthest step tracked so far: going back and forward again does not count twice.
    const furthest = useRef(-1);
    // Each start over draws the fields anew, empty.
    const [round, setRound] = useState(0);

    const steps: readonly Step[] = props.steps ?? [];
    const count = steps.length;
    const fields = steps.flatMap((entry) => entry.fields);
    // An optional field says so when the form also has required ones.
    const marks = fields.some((field) => field.required === true);
    const sent = step >= count;
    const busy = requests.status === "submitting";

    useEffect(() => {
      const shown = root.current?.querySelector<HTMLElement>(".step.now");
      if (shown === null || shown === undefined || typeof ResizeObserver === "undefined") return;
      const measure = () => {
        // 0 means no layout (a test DOM, a hidden page): the stage keeps its natural height.
        if (shown.offsetHeight > 0) setHeight(shown.offsetHeight);
      };
      measure();
      const watcher = new ResizeObserver(measure);
      watcher.observe(shown);
      return () => {
        watcher.disconnect();
      };
    }, [step, round]);
    useEffect(() => {
      if (moves > 0) root.current?.querySelector<HTMLElement>(".step.now [data-head]")?.focus();
    }, [moves]);
    useEffect(() => {
      if (refusals > 0) root.current?.querySelector<HTMLElement>(".step.now [data-bad]")?.focus();
    }, [refusals]);

    /** Every answer so far: what was picked, and what each typed field holds now. */
    const answers = (): Answers => {
      const typed: Record<string, Value> = {};
      root.current?.querySelectorAll("[data-typed]").forEach((element) => {
        const id = element.getAttribute("data-typed");
        if (id !== null) typed[id] = fieldValue(element);
      });
      return { ...picked, ...typed };
    };
    /** Tracks a step the visitor reaches for the first time, for the page's funnel. */
    const reach = (index: number) => {
      if (index >= count || index <= furthest.current) return;
      furthest.current = index;
      track("step", { step: index + 1, of: count });
    };
    // The first step counts once the form is seen, not when it is merely on the page.
    useEffect(() => {
      if (seen && count > 0) reach(step);
    }, [seen, count]);
    const go = (next: number) => {
      setStep(next);
      setProblems({});
      setMoves((moved) => moved + 1);
      if (next < count) emit("step", { step: next + 1 });
      reach(next);
    };
    handle({
      reset: () => {
        setStep(0);
        setPicked({});
        setProblems({});
        setSentAnswers({});
        setRound((done) => done + 1);
        pending.current = undefined;
        requests.reset();
        // A new run of the funnel: its first step counts again.
        furthest.current = -1;
        if (seen && count > 0) reach(0);
      },
    });
    /** Takes the problem of an answer away once the visitor changes it. */
    const forgive = (id: string) => {
      if (problems[id] !== undefined) setProblems({ ...problems, [id]: undefined });
    };
    const pick = (id: string, value: Value) => {
      setPicked({ ...picked, [id]: value });
      forgive(id);
    };
    const onSubmit = (event: Event) => {
      event.preventDefault();
      if (sent || busy) return;
      const given = answers();
      const found = problemsOf(steps[step], given);
      if (Object.keys(found).length > 0) {
        setProblems(found);
        setRefusals((refused) => refused + 1);
        return;
      }
      if (step < count - 1) {
        go(step + 1);
        return;
      }
      const email = emailOf(steps, given);
      const form = event.currentTarget as HTMLFormElement;
      const submission = requests.submit(
        { answers: storedOf(steps, given), ...(email === undefined ? {} : { email }) },
        { honeypot: honeypotOf(form) },
      );
      if (submission === pending.current) return;
      pending.current = submission;
      void submission.then((outcome) => {
        track("request", { ok: outcome.ok });
        if (!outcome.ok) return;
        setSentAnswers(given);
        go(count);
        emit("submit", { picked: pickedOf(steps, given) });
      });
    };

    const refusal =
      requests.status === "error" && Object.keys(requests.fieldErrors).length === 0
        ? requests.error?.message
        : undefined;
    const firstEmail = fields.find((field) => kindOf(field) === "email");
    const panel = (at: number) => cx("step", at === step ? "now" : at < step ? "before" : "after");
    /** What is wrong with an answer, in words: the form's own check, then the server's. */
    const errorOf = (field: Field): string | undefined => {
      const problem = problems[field.id];
      if (problem !== undefined) return t(PROBLEM_TEXT[problem]);
      return field === firstEmail ? requests.fieldErrors["email"] : undefined;
    };
    const bad = (field: Field) => (errorOf(field) === undefined ? undefined : "");
    const labelOf = (field: Field) =>
      marks && field.required !== true ? `${field.label} (${t("optional")})` : field.label;
    /** The ids of a field's options: their places, since two options may read alike. */
    const optionsOf = (field: Field, most: number) =>
      (field.options ?? []).slice(0, most).map((label, at) => ({ id: String(at), label }));
    const placesOf = (field: Field): string[] => {
      const value = picked[field.id];
      const chosen = typeof value === "string" ? [value] : (value ?? []);
      return (field.options ?? [])
        .map((label, at) => (chosen.includes(label) ? String(at) : undefined))
        .filter((place) => place !== undefined);
    };
    const labelsOf = (field: Field, places: readonly string[]) =>
      places.map((place) => field.options?.[Number(place)]).filter((label) => label !== undefined);

    const control = (field: Field, heading: string) => {
      const kind = kindOf(field);
      const error = errorOf(field);
      if (kind === "choice" || kind === "multiple")
        return (
          <div class="group" key={field.id}>
            <nd-choice-group
              exportparts={EXPORT_PARTS["nd-choice-group"]}
              label={labelOf(field)}
              // A group whose label is the step's heading keeps it for screen readers only.
              hideLabel={field.label === heading}
              mode={kind === "multiple" ? "multiple" : "single"}
              options={optionsOf(field, 8)}
              selected={placesOf(field)}
              data-bad={bad(field)}
              locale={locale}
              {...on<{ selected: readonly string[] }>("nd-choice-group:change", ({ selected }) => {
                const labels = labelsOf(field, selected);
                pick(field.id, kind === "multiple" ? labels : (labels[0] ?? ""));
              })}
            />
            {error === undefined ? null : (
              <p class="nd-error err" role="alert">
                {error}
              </p>
            )}
          </div>
        );
      if (kind === "select")
        return (
          <nd-select-menu
            exportparts={EXPORT_PARTS["nd-select-menu"]}
            key={field.id}
            label={labelOf(field)}
            hint={field.hint}
            options={optionsOf(field, 50)}
            selected={placesOf(field)[0]}
            error={error}
            data-bad={bad(field)}
            locale={locale}
            {...on<{ selected: string }>("nd-select-menu:change", ({ selected }) => {
              pick(field.id, labelsOf(field, [selected])[0] ?? "");
            })}
          />
        );
      if (kind === "date")
        return (
          <nd-date-field
            exportparts={EXPORT_PARTS["nd-date-field"]}
            key={field.id}
            label={labelOf(field)}
            hint={field.hint}
            value={textOf(picked[field.id]) === "" ? undefined : textOf(picked[field.id])}
            error={error}
            data-bad={bad(field)}
            locale={locale}
            {...on<{ value: string }>("nd-date-field:change", ({ value }) => {
              pick(field.id, value);
            })}
          />
        );
      if (kind === "check")
        return (
          <nd-check-box
            exportparts={EXPORT_PARTS["nd-check-box"]}
            key={field.id}
            label={field.label}
            hint={field.hint}
            checked={textOf(picked[field.id]) !== ""}
            error={error}
            data-bad={bad(field)}
            locale={locale}
            {...on<{ checked: boolean }>("nd-check-box:change", ({ checked }) => {
              pick(field.id, checked ? t("yes") : "");
            })}
          />
        );
      return (
        <nd-text-field
          exportparts={EXPORT_PARTS["nd-text-field"]}
          key={field.id}
          kind={kind === "long" ? "text" : kind}
          rows={kind === "long" ? 3 : 1}
          required={field.required === true}
          maxLength={MAX_LENGTH[kind]}
          label={labelOf(field)}
          hint={field.hint}
          error={error}
          data-typed={field.id}
          data-bad={bad(field)}
          locale={locale}
          {...on("nd-text-field:input", () => {
            forgive(field.id);
          })}
        />
      );
    };
    const summary = sent
      ? fields.filter((field) => field.summary === true && textOf(sentAnswers[field.id]) !== "")
      : [];

    // Nothing to show until the page gives its content.
    if (steps.length === 0) return <form class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <form
        class={rootClass(props.theme, seen, "root", "nd-tile", sent && "sent")}
        ref={root}
        noValidate
        aria-label={t("form")}
        onSubmit={onSubmit}
      >
        <div class="top nd-rise" part={part("progress")} aria-hidden="true">
          <p class="count">
            {sent ? (
              <b>{t("done")}</b>
            ) : (
              <>
                {t("step")}
                <b>
                  <Roll text={String(step + 1)} />
                </b>
                / {count}
              </>
            )}
          </p>
          <ol class="bar">
            {steps.map((_, at) => (
              <li key={at} class={cx(at === step ? "now" : at < step && "past")} />
            ))}
          </ol>
        </div>

        <div
          class="stage nd-rise"
          style={{
            "--nd-i": "1",
            ...(height === undefined ? {} : { "--h": `${String(height)}px` }),
          }}
        >
          {steps.map((entry, at) => (
            <div class={panel(at)} part={part("step")} key={`${String(round)}-${String(at)}`}>
              <Heading level={props.level} class="h" tabIndex={-1} data-head="">
                <span class="nd-sr">{t("stepOf", { n: at + 1, total: count })}</span>
                {entry.heading}
              </Heading>
              {givenText(entry.text) === undefined ? null : <p class="lead">{entry.text}</p>}
              {entry.fields.map((field) => control(field, entry.heading))}
              {givenText(entry.note) === undefined ? null : (
                <p class="note" part={part("note")}>
                  {entry.note}
                </p>
              )}
              {at === count - 1 ? <Honeypot /> : null}
              {at === count - 1 && refusal !== undefined ? (
                <p class="nd-error err" role="alert">
                  {refusal}
                </p>
              ) : null}
            </div>
          ))}

          <div class={cx(panel(count), "done")} part={part("done")}>
            <nd-success-panel
              exportparts={EXPORT_PARTS["nd-success-panel"]}
              level={props.level}
              heading={t("sent")}
              text={t("reply")}
              waiting={!sent}
              data-head=""
              locale={locale}
            >
              {t("sent")}
            </nd-success-panel>
            {summary.length === 0 ? null : (
              <dl class="sum">
                {summary.map((field) => (
                  <div key={field.id}>
                    <dt>{field.label}</dt>
                    <dd>{textOf(sentAnswers[field.id])}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>

        <div class={cx("nd-fold", "nd-rise", sent && "shut")} style={{ "--nd-i": "2" }}>
          <div>
            <div class="nav">
              <nd-button
                exportparts={EXPORT_PARTS["nd-button"]}
                class={cx("back", step === 0 && "gone")}
                part={part("back")}
                variant="outline"
                icon="arrow-left"
                iconSide="start"
                label={t("back")}
                disabled={step === 0 || busy}
                locale={locale}
                {...on("nd-button:press", () => {
                  if (step > 0 && !busy) go(step - 1);
                })}
              >
                {t("back")}
              </nd-button>
              <nd-button
                exportparts={EXPORT_PARTS["nd-button"]}
                part={part("button")}
                submit
                label={t(step < count - 1 ? "next" : "send")}
                icon="arrow-right"
                state={busy ? "busy" : "idle"}
                locale={locale}
              >
                {t(step < count - 1 ? "next" : "send")}
              </nd-button>
            </div>
          </div>
        </div>
        <span class="nd-sr" role="status">
          {sent ? `${t("sent")}. ${t("reply")}` : ""}
        </span>
      </form>
    );
  },
});
