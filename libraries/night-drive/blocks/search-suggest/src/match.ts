/**
 * The matching of the search suggestions, pure: which items a typed text finds, where
 * the match sits in each label and where the arrow keys take the active row. No DOM and no
 * network, so the tests read lists.
 */

/** An item the field can suggest. */
export interface Item {
  readonly id: string;
  readonly label: string;
  readonly kind?: string | undefined;
  /** Where picking the item takes the visitor. */
  readonly link?: string | undefined;
}

/** An item found, with the place of the match in its label (in code points, `end` exclusive). */
export interface Match {
  readonly item: Item;
  readonly start: number;
  readonly end: number;
}

/**
 * A text as the matcher compares it: one entry per code point, lower case and without accents, so
 * "Sao" finds "São" and the positions still point into the original text.
 *
 * @param text - Any text.
 * @returns The folded code points, as many as the text has.
 */
export const fold = (text: string): string[] =>
  Array.from(text, (point) => {
    const bare = Array.from(point.normalize("NFD"))[0] ?? point;
    const lower = bare.toLowerCase();
    // A letter whose lower case is longer (rare) would shift the positions: keep it as it is.
    return Array.from(lower).length === 1 ? lower : bare;
  });

/** Where `needle` starts in `hay` from `from` on, or -1. */
const indexOf = (hay: readonly string[], needle: readonly string[], from: number): number => {
  for (let at = from; at + needle.length <= hay.length; at += 1) {
    if (needle.every((point, offset) => hay[at + offset] === point)) return at;
  }
  return -1;
};

/**
 * The items a typed text finds.
 *
 * @param items - The items the field knows.
 * @param query - What was typed (spaces around it are ignored).
 * @param limit - The most matches to return.
 * @returns The matches: labels that start with the text first, then labels with a word that starts
 * with it, then the rest, each group in the order of `items`. Empty for an empty text.
 */
export const findMatches = (items: readonly Item[], query: string, limit: number): Match[] => {
  const needle = fold(query.trim());
  if (needle.length === 0) return [];
  const ranked: { match: Match; rank: number }[] = [];
  for (const item of items) {
    const hay = fold(item.label);
    let at = indexOf(hay, needle, 0);
    if (at === -1) continue;
    let first = at;
    let rank = at === 0 ? 0 : 2;
    // Prefer a match at the start of a word over an earlier one in the middle of a word.
    while (rank === 2 && at !== -1) {
      if (/\s/.test(hay[at - 1] ?? "")) {
        first = at;
        rank = 1;
      }
      at = indexOf(hay, needle, at + 1);
    }
    ranked.push({ match: { item, start: first, end: first + needle.length }, rank });
  }
  return ranked
    .map((entry, order) => ({ ...entry, order }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.match);
};

/**
 * The items as the site gave them, for a field whose results the site finds: nothing is filtered or
 * reordered, and the typed text is marked where a label has it.
 *
 * @param items - The results of the site.
 * @param query - What was typed.
 * @param limit - The most rows to return.
 * @returns One match per item, in order; `start` and `end` are both 0 where the label does not
 * have the text.
 */
export const listMatches = (items: readonly Item[], query: string, limit: number): Match[] => {
  const needle = fold(query.trim());
  return items.slice(0, Math.max(0, limit)).map((item) => {
    const at = needle.length === 0 ? -1 : indexOf(fold(item.label), needle, 0);
    return at === -1 ? { item, start: 0, end: 0 } : { item, start: at, end: at + needle.length };
  });
};

/**
 * A label cut around its match, for the highlight.
 *
 * @param match - A match of `findMatches`.
 * @returns The text before the match, the matched text and the text after it (any may be empty).
 */
export const segments = (match: Match): [string, string, string] => {
  const points = Array.from(match.item.label);
  return [
    points.slice(0, match.start).join(""),
    points.slice(match.start, match.end).join(""),
    points.slice(match.end).join(""),
  ];
};

/**
 * The active row after a key.
 *
 * @param active - The index of the active row, or -1 for none.
 * @param key - The `key` of the keyboard event.
 * @param count - How many rows there are.
 * @returns The new index (the arrows wrap around), or undefined when the key does not move the
 * active row or there is no row.
 */
export const moveActive = (active: number, key: string, count: number): number | undefined => {
  if (count <= 0) return undefined;
  if (key === "ArrowDown") return active >= count - 1 ? 0 : active + 1;
  if (key === "ArrowUp") return active <= 0 ? count - 1 : active - 1;
  return undefined;
};
