/**
 * The small surfaces components share: a tile, its title and caption, a chip, a big number, an
 * error line, a tooltip, and the look of a plain field. Add `surfaceStyles` (or `fieldStyles`) to a
 * component's `styles` after `baseStyles` to use the classes.
 */
import { css } from "./css";

/**
 * The rules of `.cb-tile`, `.cb-title`, `.cb-cap`, `.cb-chip`, `.cb-big`, `.cb-error`, `.cb-hint`,
 * `.cb-glide`, `.cb-grow` and `.cb-tip`.
 */
export const surfaceStyles = css`
  .cb-tile {
    padding: 20px;
    border: var(--g-bw) solid var(--g-edge);
    border-radius: var(--g-r);
    background-color: var(--g-cap);
    box-shadow: var(--g-shadow);
  }
  .cb-title {
    margin: 0;
    font-family: var(--g-round);
    font-size: 16px;
    font-weight: 800;
    letter-spacing: -0.01em;
    line-height: 1.3;
  }
  .cb-cap {
    margin: 0;
    font-family: var(--g-round);
    font-size: 14px;
    font-weight: 800;
    color: var(--g-ink);
  }
  .cb-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 9px;
    font-family: var(--g-round);
    font-size: 12px;
    font-weight: 800;
    white-space: nowrap;
    border: 2px solid var(--g-edge);
    border-radius: var(--g-pill);
    color: var(--g-on-play);
    background-color: var(--g-lime);
  }
  /* A big number, with its unit on the baseline. */
  .cb-big {
    display: flex;
    align-items: baseline;
    gap: 3px;
    margin: 0;
    font-size: 46px;
    line-height: 1;
  }
  /* A problem said in words, under what it is about. */
  .cb-error {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    color: var(--g-bad);
  }
  /* A small diamond before the problem: a shape, not a word. */
  .cb-error::before {
    content: "";
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-inline-end: 7px;
    vertical-align: 1px;
    border-radius: 2px;
    background-color: currentColor;
    transform: rotate(45deg);
  }
  /* A line of help under what it is about. */
  .cb-hint {
    margin: 0;
    font-size: 13px;
    line-height: 1.4;
    color: var(--g-ink2);
  }
  /* The highlight of the active row of a list: one bar that glides to it. The list sets --row
     (the height of a row) and --at (the row it is on); .off hides it. */
  .cb-glide {
    position: absolute;
    inset: 0 0 auto;
    height: var(--row);
    border-radius: var(--g-r3);
    background-color: var(--g-a);
    box-shadow: inset 0 -3px 0 var(--g-a-edge);
    transform: translateY(calc(var(--at) * var(--row)));
    transition:
      transform 0.4s var(--g-spring),
      opacity 0.2s linear;
    pointer-events: none;
  }
  .cb-glide.off {
    opacity: 0;
  }
  /* A link whose underline grows from its start on hover. --cb-line is its color, --cb-line-y
     how far it sits from the bottom. */
  .cb-grow {
    text-decoration: none;
    background-image: linear-gradient(var(--cb-line, currentColor), var(--cb-line, currentColor));
    background-repeat: no-repeat;
    background-position: 0 calc(100% - var(--cb-line-y, 3px));
    background-size: 0 3px;
    transition:
      color 0.2s linear,
      background-size 0.4s var(--g-out);
  }
  .cb-grow:dir(rtl) {
    background-position: 100% calc(100% - var(--cb-line-y, 3px));
  }
  .cb-grow:hover {
    background-size: 100% 3px;
  }
  /* The look of a small tooltip; the component places it. */
  .cb-tip {
    padding: 6px 12px;
    font-family: var(--g-round);
    font-size: 13px;
    font-weight: 700;
    line-height: 1.4;
    white-space: nowrap;
    border: var(--g-bw) solid var(--g-edge);
    border-radius: var(--g-r3);
    color: var(--g-ink);
    background-color: var(--g-cap);
    box-shadow: var(--g-shadow);
    pointer-events: none;
  }
`;

/**
 * The rules of `.cb-field`: a plain field, for a component that draws its own control (the
 * select's button). A labelled text input is the `cb-text-field` component instead.
 */
export const fieldStyles = css`
  .cb-field {
    width: 100%;
    height: 46px;
    padding: 0 14px;
    font: inherit;
    font-family: var(--g-round);
    font-size: 15px;
    font-weight: 700;
    color: var(--g-ink);
    background-color: var(--g-cap);
    border: var(--g-bw) solid var(--g-edge);
    border-radius: var(--g-r2);
    box-shadow: inset 0 4px 0 var(--g-well);
    transition:
      box-shadow 0.15s linear,
      border-color 0.15s linear;
  }
  /* A field that opens a list: a key with its value and a mark. */
  button.cb-field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    text-align: start;
    cursor: pointer;
    box-shadow:
      var(--g-shadow),
      inset 0 -4px 0 var(--g-well);
    transition:
      transform 0.07s ease-out,
      box-shadow 0.07s ease-out;
  }
  button.cb-field:active {
    transform: translateY(var(--g-depth));
    box-shadow:
      0 0 0 var(--g-edge),
      inset 0 -2px 0 var(--g-well);
  }
  button.cb-field[disabled] {
    cursor: not-allowed;
  }
  .cb-field.bad {
    border-color: var(--g-bad);
  }
  /* What the field shows while it has no value. */
  .cb-field .none {
    color: var(--g-ink3);
  }
  .cb-field::placeholder {
    color: var(--g-ink3);
  }
  .cb-field:focus-visible {
    outline: none;
    border-color: var(--g-a);
    box-shadow:
      inset 0 4px 0 var(--g-well),
      0 0 0 4px var(--g-a-hover);
  }
  button.cb-field:focus-visible {
    box-shadow:
      var(--g-shadow),
      0 0 0 4px var(--g-a-hover);
  }
`;
