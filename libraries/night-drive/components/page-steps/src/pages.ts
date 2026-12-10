/**
 * The pure part of the pagination: which page numbers show for a current page. No DOM, so the
 * tests read lists.
 */
import { clamp } from "../../../shared/numbers";

/** A slot of the row: a page number, or a gap that stands for the pages left out. */
export type Slot = number | "gap";

/**
 * The slots of the row. The first and the last page always show, with `around` pages on each
 * side of the current one; a single page left out shows instead of a gap.
 *
 * @param total - How many pages there are.
 * @param page - The current page, from 1.
 * @param around - How many pages show on each side of the current one.
 * @returns The slots, in order; empty for no pages.
 */
export const slotsOf = (total: number, page: number, around = 1): Slot[] => {
  const count = Math.max(0, Math.floor(total));
  if (count === 0) return [];
  const current = clamp(Math.round(page), 1, count);
  const side = Math.max(0, Math.floor(around));
  // The window keeps its size near the ends, so the row does not change width as it moves.
  const size = side * 2 + 1;
  const from = Math.max(2, Math.min(current - side, count - size));
  const to = Math.min(count - 1, Math.max(current + side, size + 1));
  const slots: Slot[] = [1];
  if (from > 2) slots.push(from === 3 ? 2 : "gap");
  for (let at = from; at <= to; at += 1) slots.push(at);
  if (to < count - 1) slots.push(to === count - 2 ? count - 1 : "gap");
  if (count > 1) slots.push(count);
  return slots;
};

/**
 * The address of a page.
 *
 * @param pattern - An address with `{page}` where the number goes (`/blog?page={page}`).
 * @param page - The page.
 * @returns The address, or `undefined` for a pattern without `{page}`.
 */
export const pageLink = (pattern: string | undefined, page: number): string | undefined =>
  pattern?.includes("{page}") === true ? pattern.replaceAll("{page}", String(page)) : undefined;
