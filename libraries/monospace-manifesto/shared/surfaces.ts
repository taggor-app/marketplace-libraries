/**
 * The small surfaces components share: a field's label, hint and error line, the highlight of a
 * list's active row, a tooltip, and the look of a plain text input. Add `surfaceStyles` (or
 * `fieldStyles`) to a component's `styles` after `baseStyles` to use the classes.
 */
import { css } from "./css";

/** The rules of `.mm-cap`, `.mm-hint`, `.mm-error`, `.mm-glide` and `.mm-tip`. */
export const surfaceStyles = css`
  /* The label of a field: it reads like a comment above the line it is about. */
  .mm-cap {
    margin: 0;
    font-size: 12.5px;
    line-height: 18px;
    color: var(--g-ink2);
  }
  .mm-cap::before {
    content: "// " / "";
    color: var(--g-ink3);
  }
  /* A line of help under what it is about. */
  .mm-hint {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--g-ink2);
  }
  /* A problem said in words, in full ink behind an inverted ! block: never color alone. */
  .mm-error {
    margin: 0;
    font-size: 12.5px;
    font-weight: 700;
    line-height: 1.45;
    color: var(--g-ink);
    animation: mm-type var(--g-type);
  }
  .mm-error::before {
    content: "!" / "";
    display: inline-block;
    margin-inline-end: 1ch;
    padding: 0 0.5ch;
    font-weight: 800;
    color: var(--g-on-a);
    background-color: var(--g-ink);
    border-radius: var(--g-r3);
  }
  @keyframes mm-type {
    from {
      clip-path: inset(0 100% 0 0);
    }
  }
  /* The highlight of the active row of a list: an inverted block that jumps to it. The list sets
     --row (the height of a row) and --at (the row it is on); .off hides it. */
  .mm-glide {
    position: absolute;
    inset: 0 0 auto;
    height: var(--row);
    border-radius: var(--g-r3);
    background-color: var(--g-ink);
    transform: translateY(calc(var(--at) * var(--row)));
    transition: transform var(--g-snap);
    pointer-events: none;
  }
  .mm-glide.off {
    opacity: 0;
  }
  /* The look of a small tooltip: an inverted block of text; the component places it. */
  .mm-tip {
    padding: 4px 1ch;
    font-size: 12.5px;
    line-height: 1.45;
    white-space: nowrap;
    border-radius: var(--g-r3);
    color: var(--g-on-a);
    background-color: var(--g-ink);
    pointer-events: none;
  }
`;

/**
 * The rules of `.mm-field`: a plain text input or a button that opens something, for a component
 * that must own its control (a combobox). A labelled form field is `mm-text-field` instead.
 */
export const fieldStyles = css`
  .mm-field {
    width: 100%;
    height: 46px;
    padding: 0 1.2ch;
    font: inherit;
    font-size: 15px;
    font-weight: 700;
    color: var(--g-ink);
    background-color: transparent;
    border: var(--g-bw) solid var(--g-line);
    border-radius: var(--g-r);
    transition: border-color var(--g-snap);
  }
  /* A field that opens something (a select): a button with its value and a mark. */
  button.mm-field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1ch;
    text-align: start;
    cursor: pointer;
  }
  button.mm-field[disabled] {
    cursor: not-allowed;
  }
  /* A field with a problem: the border breaks into dashes, so it shows without color. */
  .mm-field.bad {
    border-style: dashed;
    border-color: var(--g-ink);
  }
  /* What the field shows while it has no value. */
  .mm-field .none {
    font-weight: 400;
    color: var(--g-ink3);
  }
  .mm-field::placeholder {
    font-weight: 400;
    color: var(--g-ink3);
  }
  .mm-field:hover {
    border-color: var(--g-ink2);
  }
  .mm-field:focus-visible {
    outline: none;
    border-color: var(--g-ink);
    box-shadow: inset 0 0 0 1px var(--g-ink);
  }
`;
