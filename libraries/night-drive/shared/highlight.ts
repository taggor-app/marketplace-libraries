/**
 * Highlighting one item of a few (a segment of a ring, a row of its legend): the pointer or the
 * focus points at one for a moment, a press pins one until the next press.
 */
import { useState } from "preact/hooks";

import { css } from "./css";

/**
 * The item to highlight.
 *
 * @param hot - The item under the pointer or the focus, if any.
 * @param pinned - The item pinned by a press, if any.
 * @param count - How many items there are.
 * @returns The hot item, else the pinned one; `null` for none or for one that no longer exists.
 */
export const activeIndex = (
  hot: number | null,
  pinned: number | null,
  count: number,
): number | null => {
  const at = hot ?? pinned;
  return at === null || at < 0 || at >= count ? null : at;
};

/** What `useHighlight` gives a component. */
export interface Highlight {
  /** The item to show as highlighted, `null` for none. */
  readonly active: number | null;
  /** The item pinned by a press, `null` for none. */
  readonly pinned: number | null;
  /** Points at an item (the pointer or the focus is on it), or at none with `null`. */
  readonly point: (index: number | null) => void;
  /** Pins an item, or lets it go when it was the pinned one; answers whether it is pinned now. */
  readonly togglePin: (index: number) => boolean;
}

/**
 * The highlight of a set of items.
 *
 * @param count - How many items there are.
 * @returns The highlighted item and how to change it.
 */
export const useHighlight = (count: number): Highlight => {
  const [hot, setHot] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  return {
    active: activeIndex(hot, pinned, count),
    pinned,
    point: setHot,
    togglePin: (index) => {
      const next = pinned === index ? null : index;
      setPinned(next);
      return next !== null;
    },
  };
};

/**
 * The rules of a legend whose rows are toggle buttons: `.nd-legend` (the list) and
 * `.nd-legend-row` (a row, `.on` while highlighted). While an ancestor has `.has` (something is
 * highlighted), the other rows dim. The component sets the row's columns.
 */
export const legendStyles = css`
  .nd-legend {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .nd-legend-row {
    display: grid;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 38px;
    padding: 0 10px;
    font: inherit;
    font-size: 14px;
    text-align: start;
    color: var(--g-ink);
    background-color: transparent;
    border: 0;
    border-radius: var(--g-r3);
    cursor: pointer;
    transition:
      background-color 0.2s linear,
      opacity 0.25s linear;
  }
  .nd-legend-row:focus-visible {
    outline-offset: 0;
  }
  .has .nd-legend-row {
    opacity: 0.55;
  }
  .has .nd-legend-row.on {
    opacity: 1;
    background-color: var(--g-fill);
  }
  .nd-legend-row[aria-pressed="true"] {
    box-shadow: inset 0 0 0 1px var(--g-line);
  }
`;
