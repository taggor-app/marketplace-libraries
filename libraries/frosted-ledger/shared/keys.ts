/**
 * Keyboard helpers for groups with one tab stop (a radio group, tabs, a toolbar): which item an
 * arrow key moves to, and moving the focus there.
 */

/** The arrow keys a group answers: both pairs, or only the pair of its direction. */
export type KeyAxis = "both" | "horizontal" | "vertical";

const forward = (key: string, axis: KeyAxis): boolean =>
  (key === "ArrowRight" && axis !== "vertical") || (key === "ArrowDown" && axis !== "horizontal");
const backward = (key: string, axis: KeyAxis): boolean =>
  (key === "ArrowLeft" && axis !== "vertical") || (key === "ArrowUp" && axis !== "horizontal");

/**
 * The item a key moves to in a group that wraps around (a radio group, tabs).
 *
 * @param key - The `key` of a keyboard event.
 * @param index - The current item.
 * @param count - How many items the group has.
 * @param axis - Which arrows move: a group laid out one way leaves the other arrows to the page.
 * @returns The next item for the arrow keys (wrapping), the first for Home, the last for End;
 * `undefined` for any other key or an empty group.
 */
export const rovingIndex = (
  key: string,
  index: number,
  count: number,
  axis: KeyAxis = "both",
): number | undefined => {
  if (count <= 0) return undefined;
  if (forward(key, axis)) return (index + 1) % count;
  if (backward(key, axis)) return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return undefined;
};

/**
 * Moves the focus to the nth element of a group.
 *
 * @param group - The element that holds the items.
 * @param selector - What an item matches (`[role=radio]`).
 * @param index - The item to focus; nothing happens when it does not exist.
 */
export const focusNth = (group: Element, selector: string, index: number): void => {
  group.querySelectorAll<HTMLElement>(selector)[index]?.focus();
};
