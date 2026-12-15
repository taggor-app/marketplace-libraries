/**
 * The pure parts of the radio group: which option is chosen and which one holds the tab stop.
 * No DOM, so the tests read values.
 */

/** A choice as the `options` prop gives it. */
export interface Radio {
  readonly id: string;
  readonly label: string;
  readonly hint?: string | undefined;
}

/** How the radios are laid out: in a column, or along a line that wraps. */
export const LAYOUTS = ["stack", "row"] as const;

/**
 * The option chosen, by position.
 *
 * @param options - The options, in order.
 * @param selected - The id asked for.
 * @returns Its index, or -1 when nothing is chosen or the value is not among the options.
 */
export const indexOfValue = (options: readonly Radio[], selected: string | undefined): number =>
  selected === undefined ? -1 : options.findIndex((option) => option.id === selected);

/**
 * The option that holds the group's one tab stop: the chosen one, or the first when none is.
 *
 * @param chosen - The index of the chosen option, or -1.
 * @param count - How many options there are.
 * @returns The index of the option that takes the focus from the page.
 */
export const tabStop = (chosen: number, count: number): number =>
  chosen >= 0 && chosen < count ? chosen : 0;
