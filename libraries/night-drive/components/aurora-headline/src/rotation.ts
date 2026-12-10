/**
 * The pure parts of the aurora headline: the list of rotating words, whose turn it is
 * and the one sentence a screen reader gets. No DOM, so the tests read values.
 */

/** The most words the headline rotates through. */
export const MAX_WORDS = 8;

/**
 * The words the headline rotates through.
 *
 * @param words - The `words` prop, or nothing.
 * @param fallback - The default words of the locale.
 * @returns The trimmed, non-empty words (at most `MAX_WORDS`); `fallback` when none is left.
 */
export const cleanWords = (
  words: readonly string[] | undefined,
  fallback: readonly string[],
): string[] => {
  const kept = (words ?? [])
    .map((word) => word.trim())
    .filter((word) => word !== "")
    .slice(0, MAX_WORDS);
  return kept.length === 0 ? [...fallback] : kept;
};

/** Which word is on show and which one is leaving. */
export interface Turn {
  readonly current: number;
  /** The word that was on show before; -1 before the first rotation. */
  readonly previous: number;
}

/** The first turn: the first word, nothing leaving. */
export const FIRST_TURN: Turn = { current: 0, previous: -1 };

/**
 * The turn after this one.
 *
 * @param turn - The turn now.
 * @param count - How many words there are.
 * @returns The next word on show (wrapping to the first) with the current one leaving; the same
 * turn with fewer than two words.
 */
export const nextTurn = (turn: Turn, count: number): Turn =>
  count < 2 ? turn : { current: (turn.current + 1) % count, previous: turn.current % count };

/** What a word is doing: on show, leaving upward, or waiting below for its turn. */
export type WordState = "in" | "out" | "wait";

/**
 * What the word at `at` is doing in a turn.
 *
 * @param at - The word's index.
 * @param turn - The turn now.
 * @param count - How many words there are.
 * @returns `in` for the word on show, `out` for the one that just left, `wait` for the others.
 */
export const wordState = (at: number, turn: Turn, count: number): WordState => {
  if (count === 0) return "wait";
  if (at === turn.current % count) return "in";
  return at === turn.previous ? "out" : "wait";
};

/**
 * The whole headline as one sentence, for assistive technology: the lead and every word once.
 *
 * @param lead - The fixed start of the headline.
 * @param words - The rotating words.
 * @returns `lead` followed by the words separated by commas.
 */
export const sentence = (lead: string, words: readonly string[]): string =>
  [lead.trim(), words.join(", ")].filter((piece) => piece !== "").join(" ");
