/**
 * The pure parts of the segmented control: finding the chosen option and placing the thumb. No
 * DOM, so the tests read values.
 */

/** An option as the `options` prop gives it. */
export interface Option {
  readonly id: string;
  readonly label: string;
  /** A short highlight after the label, like "Save 20%". */
  readonly badge?: string | undefined;
}

/** The most options the control takes. */
export const MAX_OPTIONS = 5;

/**
 * The position of the chosen option.
 *
 * @param options - Every option.
 * @param id - The id of the chosen one.
 * @returns Its index, 0 when no option has that id.
 */
export const indexOfOption = (options: readonly Option[], id: string | undefined): number => {
  const at = options.findIndex((option) => option.id === id);
  return at === -1 ? 0 : at;
};

/**
 * Where the thumb sits under an option, in percent of the rail.
 *
 * @param index - The chosen option.
 * @param count - How many options share the rail, in equal columns.
 * @returns The distance of the thumb from the rail's left and right edges.
 */
export const thumbInsets = (index: number, count: number): { left: number; right: number } => {
  if (count <= 0) return { left: 0, right: 0 };
  const round = (share: number) => Math.round(share * 100000) / 1000;
  return { left: round(index / count), right: round((count - 1 - index) / count) };
};
