/**
 * The small surfaces components share: a tile, its title and caption, a chip, the unit of a big
 * number, an error line, a tooltip, and the look of a plain text input. Add `surfaceStyles` (or
 * `fieldStyles`) to a component's `styles` after `baseStyles` to use the classes.
 */
import { css } from "./css";

/**
 * The rules of `.fl-tile`, `.fl-title`, `.fl-cap`, `.fl-chip`, `.fl-error`, `.fl-hint`,
 * `.fl-glide`, `.fl-grow` and `.fl-tip`.
 */
export const surfaceStyles = css`
  .fl-tile {
    padding: 20px;
    border-radius: var(--g-r);
    background-color: var(--g-pane);
    -webkit-backdrop-filter: var(--g-frost);
    backdrop-filter: var(--g-frost);
    box-shadow: var(--g-pane-shadow);
  }
  .fl-title {
    margin: 0;
    font-size: 16px;
    font-weight: 650;
    letter-spacing: -0.01em;
    line-height: 1.3;
  }
  .fl-cap {
    margin: 0;
    font-size: 13px;
    font-weight: 550;
    color: var(--g-ink2);
  }
  .fl-chip {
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
  .fl-big {
    display: flex;
    align-items: baseline;
    gap: 3px;
    margin: 0;
    font-size: 46px;
    line-height: 1;
  }
  /* A problem said in words, under what it is about. */
  .fl-error {
    margin: 0;
    font-size: 13px;
    font-weight: 550;
    color: var(--g-bad);
  }
  /* A line of help under what it is about. */
  .fl-hint {
    margin: 0;
    font-size: 13px;
    line-height: 1.4;
    color: var(--g-ink2);
  }
  /* The highlight of the active row of a list: one bar that glides to it. The list sets --row
     (the height of a row) and --at (the row it is on); .off hides it. */
  .fl-glide {
    position: absolute;
    inset: 0 0 auto;
    height: var(--row);
    border-radius: var(--g-r3);
    background-color: var(--g-a-soft);
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g-a) 30%, transparent);
    transform: translateY(calc(var(--at) * var(--row)));
    transition:
      transform 0.26s var(--g-spring),
      opacity 0.2s linear;
    pointer-events: none;
  }
  .fl-glide.off {
    opacity: 0;
  }
  /* A link whose underline grows from its start on hover. --fl-line is its color, --fl-line-y
     how far it sits from the bottom. */
  .fl-grow {
    text-decoration: none;
    background-image: linear-gradient(var(--fl-line, currentColor), var(--fl-line, currentColor));
    background-repeat: no-repeat;
    background-position: 0 calc(100% - var(--fl-line-y, 3px));
    background-size: 0 1.5px;
    transition:
      color 0.2s linear,
      background-size 0.4s var(--g-out);
  }
  .fl-grow:dir(rtl) {
    background-position: 100% calc(100% - var(--fl-line-y, 3px));
  }
  .fl-grow:hover {
    background-size: 100% 1.5px;
  }
  /* The look of a small tooltip; the component places it. */
  .fl-tip {
    padding: 5px 11px;
    font-size: 13px;
    line-height: 1.4;
    white-space: nowrap;
    border-radius: var(--g-r3);
    color: var(--g-ink);
    background-color: light-dark(rgb(255 255 255 / 0.86), rgb(24 33 52 / 0.9));
    -webkit-backdrop-filter: blur(20px) saturate(170%);
    backdrop-filter: blur(20px) saturate(170%);
    outline: 1px solid transparent;
    box-shadow:
      var(--g-glare),
      0 0 0 1px var(--g-hair),
      var(--g-shadow);
    pointer-events: none;
  }
`;

/**
 * The rules of `.fl-field`: a plain text input, for a component that must own its `<input>` (a
 * combobox). A labelled form field is the `fl-text-field` component instead.
 */
export const fieldStyles = css`
  .fl-field {
    width: 100%;
    height: 46px;
    padding: 0 14px;
    font: inherit;
    font-size: 15px;
    color: var(--g-ink);
    background-color: var(--g-pane-hi);
    -webkit-backdrop-filter: var(--g-frost);
    backdrop-filter: var(--g-frost);
    border: 0;
    border-radius: var(--g-r2);
    box-shadow:
      var(--g-glare),
      inset 0 0 0 1px var(--g-edge),
      0 2px 6px -2px light-dark(rgb(20 40 90 / 0.16), rgb(0 0 0 / 0.5));
    outline: 1px solid transparent;
    outline-offset: -1px;
    transition:
      box-shadow 0.2s linear,
      background-color 0.2s linear;
  }
  /* A field that opens something (a select, a date): a button with its value and a mark. */
  button.fl-field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    text-align: start;
    cursor: pointer;
  }
  button.fl-field[disabled] {
    cursor: not-allowed;
  }
  .fl-field.bad {
    box-shadow:
      var(--g-glare),
      inset 0 0 0 1.5px var(--g-bad);
  }
  /* Pressed, or open: the pane sinks into the glass. */
  button.fl-field:active:not([disabled]),
  .fl-field[aria-expanded="true"] {
    box-shadow:
      var(--g-well-in),
      inset 0 0 0 1px var(--g-a);
  }
  /* What the field shows while it has no value. */
  .fl-field .none {
    color: var(--g-ink3);
  }
  .fl-field::placeholder {
    color: var(--g-ink3);
  }
  .fl-field:hover {
    box-shadow:
      var(--g-glare),
      inset 0 0 0 1px var(--g-ink2),
      0 2px 6px -2px light-dark(rgb(20 40 90 / 0.16), rgb(0 0 0 / 0.5));
  }
  .fl-field:focus-visible {
    outline: 1px solid transparent;
    box-shadow:
      inset 0 0 0 1.5px var(--g-a-text),
      0 0 0 4px var(--g-a-soft);
  }
`;
