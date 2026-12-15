/**
 * The small surfaces components share: a tile, its title and caption, a chip, the unit of a big
 * number, an error line, a tooltip, and the look of a plain text input. Add `surfaceStyles` (or `fieldStyles`) to a component's `styles` after
 * `baseStyles` to use the classes.
 */
import { css } from "./css";

/**
 * The rules of `.nd-tile`, `.nd-title`, `.nd-cap`, `.nd-chip`, `.nd-error`, `.nd-hint`,
 * `.nd-glide`, `.nd-grow` and `.nd-tip`.
 */
export const surfaceStyles = css`
  .nd-tile {
    padding: 20px;
    border-radius: var(--g-r);
    background-color: var(--g-fill);
    box-shadow: inset 0 0 0 1px var(--g-line);
  }
  .nd-title {
    margin: 0;
    font-size: 16px;
    font-weight: 650;
    letter-spacing: -0.01em;
    line-height: 1.3;
  }
  .nd-cap {
    margin: 0;
    font-size: 13px;
    font-weight: 550;
    color: var(--g-ink2);
  }
  .nd-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 9px;
    font-size: 12px;
    font-weight: 650;
    white-space: nowrap;
    border-radius: var(--g-pill);
    color: var(--g-a-text);
    background-color: var(--g-a-soft);
  }
  /* The big number of a chart or a metric, with its unit on the baseline. */
  .nd-big {
    display: flex;
    align-items: baseline;
    gap: 3px;
    margin: 0;
    font-size: 46px;
    line-height: 1;
  }
  /* A problem said in words, under what it is about. */
  .nd-error {
    margin: 0;
    font-size: 13px;
    font-weight: 550;
    color: var(--g-bad);
  }
  /* A line of help under what it is about. */
  .nd-hint {
    margin: 0;
    font-size: 13px;
    line-height: 1.4;
    color: var(--g-ink2);
  }
  /* The highlight of the active row of a list: one bar that glides to it. The list sets --row
     (the height of a row) and --at (the row it is on); .off hides it. */
  .nd-glide {
    position: absolute;
    inset: 0 0 auto;
    height: var(--row);
    border-radius: var(--g-r3);
    background-color: var(--g-a-soft);
    transform: translateY(calc(var(--at) * var(--row)));
    transition:
      transform 0.4s var(--g-spring),
      opacity 0.2s linear;
    pointer-events: none;
  }
  .nd-glide.off {
    opacity: 0;
  }
  /* A link whose underline grows from its start on hover. --nd-line is its color, --nd-line-y
     how far it sits from the bottom. */
  .nd-grow {
    text-decoration: none;
    background-image: linear-gradient(var(--nd-line, currentColor), var(--nd-line, currentColor));
    background-repeat: no-repeat;
    background-position: 0 calc(100% - var(--nd-line-y, 3px));
    background-size: 0 1.5px;
    transition:
      color 0.2s linear,
      background-size 0.4s var(--g-out);
  }
  .nd-grow:dir(rtl) {
    background-position: 100% calc(100% - var(--nd-line-y, 3px));
  }
  .nd-grow:hover {
    background-size: 100% 1.5px;
  }
  /* The look of a small tooltip; the component places it. */
  .nd-tip {
    padding: 5px 11px;
    font-size: 13px;
    line-height: 1.4;
    white-space: nowrap;
    border-radius: var(--g-pill);
    color: var(--g-raise);
    background-color: var(--g-ink);
    box-shadow: var(--g-shadow);
    pointer-events: none;
  }
`;

/**
 * The rules of `.nd-field`: a plain text input, for a component that must own its `<input>` (a
 * combobox). A labelled form field is the `nd-text-field` component instead.
 */
export const fieldStyles = css`
  .nd-field {
    width: 100%;
    height: 46px;
    padding: 0 14px;
    font: inherit;
    font-size: 15px;
    color: var(--g-ink);
    background-color: var(--g-fill);
    border: 0;
    border-radius: var(--g-r3);
    box-shadow: inset 0 0 0 1px var(--g-line);
    transition:
      box-shadow 0.2s linear,
      background-color 0.2s linear;
  }
  /* A field that opens something (a select, a date): a button with its value and a mark. */
  button.nd-field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    text-align: start;
    cursor: pointer;
  }
  button.nd-field[disabled] {
    cursor: not-allowed;
  }
  .nd-field.bad {
    box-shadow: inset 0 0 0 1.5px var(--g-bad);
  }
  /* What the field shows while it has no value. */
  .nd-field .none {
    color: var(--g-ink3);
  }
  .nd-field::placeholder {
    color: var(--g-ink3);
  }
  .nd-field:hover {
    box-shadow: inset 0 0 0 1px var(--g-ink3);
  }
  .nd-field:focus-visible {
    outline: none;
    background-color: transparent;
    box-shadow:
      inset 0 0 0 2px var(--g-a-text),
      0 0 0 4px var(--g-a-soft);
  }
`;

/**
 * The rules of `.nd-fold`: an area that closes to no height when it gets `.shut`, and opens
 * again without it. Its only child holds the content. `--nd-fold` sets how long it takes.
 */
export const foldStyles = css`
  .nd-fold {
    display: grid;
    grid-template-rows: 1fr;
    transition:
      grid-template-rows var(--nd-fold, 0.5s) var(--g-out),
      opacity 0.3s linear,
      visibility 0s;
  }
  .nd-fold > * {
    min-height: 0;
    overflow: hidden;
  }
  .nd-fold.shut {
    grid-template-rows: 0fr;
    opacity: 0;
    visibility: hidden;
    transition:
      grid-template-rows var(--nd-fold, 0.5s) var(--g-out),
      opacity 0.3s linear,
      visibility 0s var(--nd-fold, 0.5s);
  }
`;
