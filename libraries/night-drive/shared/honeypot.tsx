/**
 * The honeypot of a form: a field people never see or reach, which only a bot fills. Its text
 * goes to Taggor with the submission (`submit(values, { honeypot })`), which drops the ones that
 * filled it.
 */
import { css } from "./css";

/** The name of the hidden field. */
const FIELD = "website";

/** The rules of `Honeypot`; add once to a form that draws it. */
export const honeypotStyles = css`
  .nd-hp {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
`;

/**
 * The hidden field. Put it inside the `<form>`.
 *
 * @returns The field, out of sight, of the tab order and of assistive technology.
 */
export const Honeypot = () => (
  <div class="nd-hp" aria-hidden="true">
    <input name={FIELD} type="text" tabIndex={-1} autocomplete="off" />
  </div>
);

/**
 * What the hidden field of a form holds.
 *
 * @param form - The form that draws a `Honeypot`.
 * @returns Its text, empty for a person.
 */
export const honeypotOf = (form: HTMLFormElement): string => {
  const field = form.elements.namedItem(FIELD);
  return field instanceof HTMLInputElement ? field.value : "";
};
