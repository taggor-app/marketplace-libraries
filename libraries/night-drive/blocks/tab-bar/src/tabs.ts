/**
 * The pure parts of the tab bar: the tab shape, which tab a value names, where a key
 * moves the selection and where the indicator sits. No DOM, so the tests read values.
 */

/** A tab as the `tabs` prop gives it: its id, its label and the text of its panel. */
export interface Tab {
  readonly id: string;
  readonly label: string;
  readonly text?: string | undefined;
}

/** The looks of the bar: a line under the selected tab or a raised pill behind it. */
export const VARIANTS = ["underline", "pill"] as const;

/**
 * The index of the tab an id names.
 *
 * @param tabs - The tabs, in order.
 * @param id - A tab id, or `undefined` when the page gave none.
 * @returns The index of the tab with that id, or 0 (the first) when none matches.
 */
export const indexOfTab = (tabs: readonly Tab[], id: string | undefined): number => {
  const at = tabs.findIndex((tab) => tab.id === id);
  return at === -1 ? 0 : at;
};

/** The indicator's distance from each side of the row of tabs, in px. */
export interface Insets {
  readonly left: number;
  readonly right: number;
}

/**
 * Where the indicator sits for a measured tab.
 *
 * @param offset - The tab's distance from the row's left edge, in px.
 * @param width - The tab's width, in px.
 * @param row - The row's width, in px.
 * @returns The distances from the left and from the right edge, never negative.
 */
export const inkInsets = (offset: number, width: number, row: number): Insets => ({
  left: Math.max(0, Math.round(offset)),
  right: Math.max(0, Math.round(row - offset - width)),
});
