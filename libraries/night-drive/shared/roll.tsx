/**
 * `Roll`: a number shown as an odometer. Each digit is a column that rolls to its place with the
 * spring, so a change of value (a price, a count) rolls instead of blinking.
 */
import { css } from "./css";

/** The ten digits of an odometer column, one per line. */
const DIGITS = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";

/**
 * The height of each digit's line, in em. The window shows 1em; the extra room keeps the digits
 * above and below out of it, even where a font draws its digits past the em box.
 */
const STEP = 1.4;

/** The rules of `Roll`; add once to a component that draws it. */
export const rollStyles = css`
  .nd-roll {
    display: inline-flex;
    align-items: baseline;
  }
  .nd-roll i {
    display: inline-block;
    height: 1em;
    line-height: 1;
    overflow: hidden;
    font-style: normal;
    vertical-align: baseline;
  }
  .nd-roll b {
    display: block;
    line-height: ${STEP};
    white-space: pre;
    font-weight: inherit;
    transition: transform 0.9s var(--g-spring);
  }
`;

/**
 * How far a column moves to show a digit in its window.
 *
 * @param digit - The digit, 0 to 9.
 * @returns The vertical offset, in em: each line is `STEP` tall with its digit in the middle.
 */
export const rollOffset = (digit: number): number =>
  Math.round((-digit * STEP - (STEP - 1) / 2) * 1000) / 1000;

/**
 * A formatted number as an odometer. Decorative: the caller gives the accessible text.
 *
 * @param props - `text`: the formatted number (digits roll, anything else is shown as is).
 * @returns The columns, hidden from assistive technology. Columns are keyed from the right, so a
 * number that gains a digit keeps its units in place.
 */
export const Roll = ({ text }: { text: string }) => {
  const cells = Array.from(text);
  return (
    <span class="nd-roll" aria-hidden="true">
      {cells.map((cell, at) =>
        /\d/.test(cell) ? (
          <i key={cells.length - at}>
            <b
              style={{
                transform: `translateY(${String(rollOffset(Number(cell)))}em)`,
                transitionDelay: `${String((cells.length - at - 1) * 45)}ms`,
              }}
            >
              {DIGITS}
            </b>
          </i>
        ) : (
          <span key={cells.length - at}>{cell}</span>
        ),
      )}
    </span>
  );
};
