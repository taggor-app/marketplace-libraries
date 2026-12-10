/**
 * The pure parts of the score survey: the scale, the band a score falls in, the score a
 * key moves to and where the gliding selection sits on the grid of pills. No DOM, so the tests read
 * values.
 */

/** The highest score of the scale (the lowest is 0). */
export const TOP = 10;

/** Every score of the scale, in order. */
export const SCORES: readonly number[] = Array.from({ length: TOP + 1 }, (_, at) => at);

/** How many pills a row holds: all of them when there is room, six when the component is narrow. */
export const COLUMNS = { wide: TOP + 1, narrow: 6 } as const;

/** The band of a score, which picks the follow-up question. */
export type Band = "low" | "mid" | "high";

/**
 * The band a score falls in.
 *
 * @param score - A score from 0 to `TOP`.
 * @returns `low` up to 6, `mid` for 7 and 8, `high` for 9 and 10.
 */
export const bandOf = (score: number): Band => (score <= 6 ? "low" : score <= 8 ? "mid" : "high");

/**
 * The score a key of the radio group moves to.
 *
 * @param score - The current score, `undefined` when none is chosen yet.
 * @param key - The `key` of a keyboard event.
 * @returns The next score (arrows step and stop at the ends, Home and End jump; the first arrow
 * from no choice lands on 0), or `undefined` for a key that does not move the choice.
 */
export const stepScore = (score: number | undefined, key: string): number | undefined => {
  if (key === "ArrowRight" || key === "ArrowUp")
    return score === undefined ? 0 : Math.min(TOP, score + 1);
  if (key === "ArrowLeft" || key === "ArrowDown")
    return score === undefined ? 0 : Math.max(0, score - 1);
  if (key === "Home") return 0;
  if (key === "End") return TOP;
  return undefined;
};

/**
 * Where a score sits on a grid of pills.
 *
 * @param score - A score from 0 to `TOP`.
 * @param columns - How many pills a row holds.
 * @returns The column and the row, both from 0.
 */
export const spot = (score: number, columns: number): { x: number; y: number } => ({
  x: score % columns,
  y: Math.floor(score / columns),
});
