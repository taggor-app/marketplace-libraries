/**
 * The pure parts of the table: the order of its rows and the next direction of a sort. No DOM, so
 * the tests read lists.
 */

/** The direction of a sort. */
export type Direction = "ascending" | "descending";

/** Which column the rows are sorted by, and how. */
export interface Sort {
  readonly column: number;
  readonly direction: Direction;
}

/**
 * The number a cell holds, whatever is written around it ("$1,250.50", "12%", "−3").
 *
 * @param cell - The text of a cell.
 * @returns The number, or `undefined` for a cell with no digits.
 */
export const numberOf = (cell: string): number | undefined => {
  const digits = cell.replace(/[−–]/g, "-").replace(/[^\d.,-]/g, "");
  if (!/\d/.test(digits)) return undefined;
  // The last dot or comma is the decimal mark when one to two digits follow it.
  const mark = Math.max(digits.lastIndexOf("."), digits.lastIndexOf(","));
  const decimals = mark === -1 ? 0 : digits.length - mark - 1;
  const whole = decimals > 0 && decimals <= 2 ? digits.slice(0, mark) : digits;
  const part = decimals > 0 && decimals <= 2 ? digits.slice(mark + 1) : "";
  const value = Number(`${whole.replace(/[.,]/g, "")}${part === "" ? "" : `.${part}`}`);
  return Number.isFinite(value) ? value : undefined;
};

/**
 * The rows in the order of a sort.
 *
 * @param rows - The rows, as the page gave them.
 * @param sort - The sort, or `undefined` for the page's order.
 * @param locale - The language texts are compared in.
 * @returns A new list. A column whose cells all hold numbers sorts by number, any other by text
 * (accents and case ignored, digits in a text compared as numbers); equal rows keep their order.
 */
export const sortedRows = (
  rows: readonly (readonly string[])[],
  sort: Sort | undefined,
  locale: string,
): readonly (readonly string[])[] => {
  if (sort === undefined) return rows;
  const cells = rows.map((row) => row[sort.column] ?? "");
  const numbers = cells.map(numberOf);
  const numeric = numbers.every((value) => value !== undefined);
  const text = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const sign = sort.direction === "ascending" ? 1 : -1;
  return rows
    .map((row, at) => ({ row, at }))
    .sort((a, b) => {
      const order = numeric
        ? (numbers[a.at] ?? 0) - (numbers[b.at] ?? 0)
        : text.compare(cells[a.at] ?? "", cells[b.at] ?? "");
      return order === 0 ? a.at - b.at : order * sign;
    })
    .map((entry) => entry.row);
};

/**
 * The sort after a press on a column's heading: ascending, then descending, then the page's
 * order again.
 *
 * @param sort - The sort now.
 * @param column - The column pressed.
 * @returns The next sort.
 */
export const nextSort = (sort: Sort | undefined, column: number): Sort | undefined => {
  if (sort?.column !== column) return { column, direction: "ascending" };
  return sort.direction === "ascending" ? { column, direction: "descending" } : undefined;
};
