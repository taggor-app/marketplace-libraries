/**
 * What form fields share: the props every field declares alike, the check that holds a form
 * back, the line of help or error under a field, and reading a child field.
 *
 * Reading a child form field. A component that is a form field (`nd-text-field`,
 * `nd-number-stepper`…) answers `value` on its element, like an `<input>`: the text it would
 * submit with a form. A parent reads it there when it sends the data itself.
 */
import { prop, useFormField } from "@taggor/component";
import type { RefObject } from "preact";

import { givenText } from "./text";

/** The `disabled` prop, the same declaration in every form field. */
export const DISABLED_PROP = prop.boolean({
  description:
    "Shows the field dimmed and refuses input; a disabled fieldset around it does the same.",
});

/** The `hint` prop, the same declaration in every field that shows a line of help. */
export const HINT_PROP = prop.string({
  maxLength: 160,
  description: "A line of help under the field.",
});

/** The `error` prop, the same declaration in every field the page can refuse. */
export const ERROR_PROP = prop.string({
  maxLength: 160,
  description: "A problem found by the page (a refusal from the server); shown under the field.",
});

/** What `useFieldCheck` needs to know of a field. */
export interface FieldCheck {
  /** What the field submits; `null` submits nothing. */
  readonly value: string | File | FormData | null;
  /** The control the browser points at when the form is refused. */
  readonly anchor: RefObject<HTMLElement>;
  /** The `error` prop: a problem the page found. */
  readonly given: string | undefined;
  /** Whether a required field has no value. */
  readonly missing: boolean;
  /** Whether the field's own complaint may show yet (the visitor has been through it). */
  readonly shown: boolean;
  /** The words for a required field left empty. */
  readonly required: string;
  /** The `disabled` prop. */
  readonly disabled: boolean;
  /** A problem of the field's own that comes before "required" (a file left out). */
  readonly extra?: string | undefined;
}

/**
 * Takes part in the page's form and says what the field shows. A hook: call it once, in `render`.
 *
 * The form is held back as soon as a required field is empty, but the field only says so once
 * the visitor has been through it; a problem of the page shows at once.
 *
 * @param check - The field's value, its control and its state.
 * @returns `disabled`: whether the field refuses input (its prop or a disabled fieldset around
 * it); `error`: the problem to show under the field, when there is one.
 */
export const useFieldCheck = (
  check: FieldCheck,
): { disabled: boolean; error: string | undefined } => {
  const outside = givenText(check.given);
  const field = useFormField({
    value: check.value,
    error: outside ?? (check.missing ? check.required : undefined),
    anchor: check.anchor,
  });
  return {
    disabled: check.disabled || field.disabled,
    error: outside ?? check.extra ?? (check.missing && check.shown ? check.required : undefined),
  };
};

/**
 * The id a control is described by: its error, else its hint, else what the field falls back to.
 * The ids are the ones `FieldMessage` draws.
 *
 * @param error - The problem shown, when there is one.
 * @param hint - The line of help, when there is one.
 * @param fallback - The id of something else that describes the control.
 * @returns The value of `aria-describedby`.
 */
export const describedBy = (
  error: string | undefined,
  hint: string | undefined,
  fallback?: string,
): string | undefined => (error !== undefined ? "err" : hint !== undefined ? "hint" : fallback);

/**
 * The line under a field: its problem, as an alert, or else its hint. Styled by `.nd-error` and
 * `.nd-hint` of the shared surfaces.
 *
 * @param props - `error`: the problem to show; `hint`: the line of help.
 * @returns The line, or nothing when the field has neither.
 */
export const FieldMessage = ({
  error,
  hint,
}: {
  error: string | undefined;
  hint: string | undefined;
}) =>
  error !== undefined ? (
    <p class="nd-error" id="err" role="alert">
      {error}
    </p>
  ) : hint === undefined ? null : (
    <p class="nd-hint" id="hint">
      {hint}
    </p>
  );

/**
 * The text a form field would submit.
 *
 * @param field - The field's element (a ref's `current`), or `null` when it is not drawn.
 * @returns Its `value`, or `""` when there is no field or it submits nothing.
 */
export const fieldValue = (field: Element | null): string => {
  const value = (field as { readonly value?: unknown } | null)?.value;
  return typeof value === "string" ? value : "";
};
