/**
 * The pure parts of the step form: its steps and fields, what is wrong with an answer and what
 * is stored. No DOM, so the tests read values.
 */
import {
  looksLikeEmail,
  looksLikeNumber,
  looksLikePhone,
  looksLikeUrl,
} from "../../../shared/text";

/** What a field takes. */
export const KINDS = [
  "text",
  "long",
  "email",
  "tel",
  "url",
  "number",
  "date",
  "choice",
  "multiple",
  "select",
  "check",
] as const;

/** The kind of a field. */
export type Kind = (typeof KINDS)[number];

/** A field of a step, as the `steps` prop gives it. */
export interface Field {
  /** What the answer is stored under. */
  readonly id: string;
  readonly label: string;
  readonly kind?: Kind | undefined;
  readonly required?: boolean | undefined;
  /** The options of a `choice`, `multiple` or `select` field. */
  readonly options?: readonly string[] | undefined;
  readonly hint?: string | undefined;
  /** Whether the answer shows in the summary once the form is sent. */
  readonly summary?: boolean | undefined;
}

/** A step of the form. */
export interface Step {
  readonly heading: string;
  readonly text?: string | undefined;
  /** A line under the fields, like how the answers are used. */
  readonly note?: string | undefined;
  readonly fields: readonly Field[];
}

/** An answer: a text, or the options ticked in a `multiple` field. */
export type Value = string | readonly string[];

/** What the visitor answered so far, by field id. */
export type Answers = Readonly<Record<string, Value | undefined>>;

/** What is wrong with an answer. */
export type Problem = "choose" | "tick" | "required" | "email" | "url" | "tel" | "number";

/** The kinds answered by picking, not by typing. */
const PICKED: readonly Kind[] = ["choice", "multiple", "select"];

/**
 * The kind of a field.
 *
 * @param field - A field.
 * @returns Its kind, `text` when it names none.
 */
export const kindOf = (field: Field): Kind => field.kind ?? "text";

/**
 * An answer as one text.
 *
 * @param value - The answer.
 * @returns The text, trimmed; the options of a `multiple` field joined with commas; `""` for no
 * answer.
 */
export const textOf = (value: Value | undefined): string =>
  typeof value === "string" ? value.trim() : (value ?? []).join(", ");

/**
 * What is wrong with one answer.
 *
 * @param field - The field.
 * @param value - Its answer.
 * @returns The problem, or `undefined` when the answer is fine: a required field needs an answer,
 * and an answer to an `email`, `url`, `tel` or `number` field must be one, by the rules
 * `nd-text-field` checks with.
 */
export const problemOf = (field: Field, value: Value | undefined): Problem | undefined => {
  const kind = kindOf(field);
  const text = textOf(value);
  if (text === "")
    return field.required !== true
      ? undefined
      : PICKED.includes(kind)
        ? "choose"
        : kind === "check"
          ? "tick"
          : "required";
  if (kind === "email") return looksLikeEmail(text) ? undefined : "email";
  if (kind === "url") return looksLikeUrl(text) ? undefined : "url";
  if (kind === "tel") return looksLikePhone(text) ? undefined : "tel";
  if (kind === "number") return looksLikeNumber(text) ? undefined : "number";
  return undefined;
};

/**
 * What a step refuses.
 *
 * @param step - The step; `undefined` for one that does not exist.
 * @param answers - What the visitor answered so far.
 * @returns The problem of each field of the step that has one, by field id.
 */
export const problemsOf = (
  step: Step | undefined,
  answers: Answers,
): Partial<Record<string, Problem>> => {
  const problems: Partial<Record<string, Problem>> = {};
  for (const field of step?.fields ?? []) {
    const problem = problemOf(field, answers[field.id]);
    if (problem !== undefined) problems[field.id] = problem;
  }
  return problems;
};

/** An answer as it is stored: the field's id, its label and what was answered. */
export interface Stored {
  readonly id: string;
  readonly label: string;
  readonly value: string;
}

/**
 * What the form stores.
 *
 * @param steps - The steps.
 * @param answers - What the visitor answered.
 * @returns One entry per field that has an answer, in the order of the form.
 */
export const storedOf = (steps: readonly Step[], answers: Answers): Stored[] =>
  steps
    .flatMap((step) => step.fields)
    .map((field) => ({ id: field.id, label: field.label, value: textOf(answers[field.id]) }))
    .filter((entry) => entry.value !== "");

/**
 * The answers that may leave in an event: the ones picked from the page's own options (a choice,
 * a tick), never what the visitor typed.
 *
 * @param steps - The steps.
 * @param answers - What the visitor answered.
 * @returns The id and the answer of each such field that has one.
 */
export const pickedOf = (
  steps: readonly Step[],
  answers: Answers,
): { id: string; value: string }[] =>
  steps
    .flatMap((step) => step.fields)
    .filter((field) => PICKED.includes(kindOf(field)) || kindOf(field) === "check")
    .map((field) => ({ id: field.id, value: textOf(answers[field.id]) }))
    .filter((entry) => entry.value !== "");

/**
 * The address the form stores on its own, so the site can answer.
 *
 * @param steps - The steps.
 * @param answers - What the visitor answered.
 * @returns The answer to the first `email` field, when it has one.
 */
export const emailOf = (steps: readonly Step[], answers: Answers): string | undefined => {
  const field = steps.flatMap((step) => step.fields).find((entry) => kindOf(entry) === "email");
  const text = field === undefined ? "" : textOf(answers[field.id]);
  return text === "" ? undefined : text;
};
