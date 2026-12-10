/**
 * The pure parts of the filter chips: which chips are selected and what a press does. No DOM, so
 * the tests read values.
 */

/** A chip as the `chips` prop gives it. */
export interface Chip {
  readonly id: string;
  readonly label: string;
}

/**
 * The selection, cleaned: only ids that exist, each once, in the order of the chips.
 *
 * @param selected - The ids asked for.
 * @param ids - The ids of every chip, in order.
 * @returns The ids of `selected` that are chips, in the order of `ids`.
 */
export const orderSelected = (selected: readonly string[], ids: readonly string[]): string[] =>
  ids.filter((id) => selected.includes(id));

/**
 * The selection after a press on a chip.
 *
 * @param selected - The ids selected now.
 * @param id - The chip pressed.
 * @returns The selection without `id` when it was selected, with it otherwise.
 */
export const toggle = (selected: readonly string[], id: string): string[] =>
  selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id];
