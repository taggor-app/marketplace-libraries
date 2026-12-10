/**
 * The open and closed state of the accordion list, pure: which rows start open and what a
 * press does in each mode. No DOM, so the tests read lists.
 */

/** How many rows may be open at once. */
export const MODES = ["single", "multiple"] as const;

/** One of `MODES`. */
export type Mode = (typeof MODES)[number];

/**
 * The rows open at the start.
 *
 * @param open - The `open` prop: the ids asked for.
 * @param ids - The ids of the rows, in order.
 * @param mode - `single` keeps only the first id that exists.
 * @returns The ids that exist, in the order of the rows, without repeats.
 */
export const initialOpen = (
  open: readonly string[],
  ids: readonly string[],
  mode: Mode,
): string[] => {
  const found = ids.filter((id, at) => open.includes(id) && ids.indexOf(id) === at);
  return mode === "single" ? found.slice(0, 1) : found;
};

/**
 * The open rows after a press on one of them.
 *
 * @param open - The ids open now.
 * @param id - The row pressed.
 * @param mode - `single` closes the others when a row opens; `multiple` leaves them.
 * @returns The new list (a new array; `open` is not changed).
 */
export const toggled = (open: readonly string[], id: string, mode: Mode): string[] => {
  if (open.includes(id)) return open.filter((other) => other !== id);
  return mode === "single" ? [id] : [...open, id];
};
