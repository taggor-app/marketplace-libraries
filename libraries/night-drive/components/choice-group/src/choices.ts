/**
 * The pure parts of the choice group: which choices are made and what a press does. No DOM, so the
 * tests read values.
 */

/** A choice as the `options` prop gives it. */
export interface Choice {
  readonly id: string;
  readonly label: string;
  readonly hint?: string | undefined;
}

/** One choice (a radio group) or any number (checkboxes). */
export const MODES = ["single", "multiple"] as const;

/** One of `MODES`. */
export type Mode = (typeof MODES)[number];

/**
 * The choices, cleaned: only ids that exist, in the order of the options, one at most in single
 * mode.
 *
 * @param selected - The ids asked for.
 * @param ids - The ids of every option, in order.
 * @param mode - `single` keeps the first.
 * @returns The ids chosen.
 */
export const cleanSelected = (
  selected: readonly string[],
  ids: readonly string[],
  mode: Mode,
): string[] => {
  const chosen = ids.filter((id) => selected.includes(id));
  return mode === "single" ? chosen.slice(0, 1) : chosen;
};

/**
 * The choices after a press on a tile.
 *
 * @param chosen - The ids chosen now.
 * @param id - The tile pressed.
 * @param mode - `single` replaces the choice; `multiple` flips the tile.
 * @returns The new choices.
 */
export const press = (chosen: readonly string[], id: string, mode: Mode): string[] => {
  if (mode === "single") return [id];
  return chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id];
};
