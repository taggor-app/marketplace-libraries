/**
 * The pure parts of the star rating: the score an arrow key moves to, the caption of a
 * score and where the sparks of a confirmed rating fly. No DOM, so the tests read values.
 */

/** How many stars the rating has. */
export const STARS = 5;

/** What the rating shows: waiting for a score, a confirmed score, the thanks after it. */
export type Phase = "idle" | "rated" | "thanked";

/** How long the confirmed score stays before the thanks, in ms. */
export const THANKS_AFTER_MS = 1500;

/**
 * The score a key of the radio group moves to.
 *
 * @param score - The current score, 0 when none is chosen yet.
 * @param key - The `key` of a keyboard event.
 * @returns The next score from 1 to `STARS` (arrows step and stop at the ends, Home and End jump),
 * or `undefined` for a key that does not move the choice.
 */
export const stepScore = (score: number, key: string): number | undefined => {
  if (key === "ArrowRight" || key === "ArrowUp") return Math.min(STARS, score + 1);
  if (key === "ArrowLeft" || key === "ArrowDown") return Math.max(1, score - 1);
  if (key === "Home") return 1;
  if (key === "End") return STARS;
  return undefined;
};

/**
 * The caption of a score.
 *
 * @param captions - One caption per star, the first for one star.
 * @param score - A score from 1 to `STARS`.
 * @returns The caption, or an empty text when the score has none.
 */
export const captionOf = (captions: readonly string[], score: number): string =>
  captions[score - 1] ?? "";

/** Where one spark lands, in px from the center of the star. */
export interface Spark {
  readonly x: number;
  readonly y: number;
}

/** The farthest a spark flies, in px: less than the space the component keeps around a star. */
export const SPARK_REACH = 26;

/**
 * Where the sparks of a confirmed rating land: evenly around the star, alternating a long and a
 * short flight so the burst is not a perfect ring.
 *
 * @param count - How many sparks.
 * @returns One landing point per spark, never farther than `SPARK_REACH` from the center.
 */
export const sparks = (count: number): Spark[] =>
  Array.from({ length: Math.max(0, count) }, (_, at) => {
    const angle = (at / count) * Math.PI * 2 - Math.PI / 2;
    const reach = at % 2 === 0 ? SPARK_REACH : SPARK_REACH * 0.68;
    return {
      x: Math.round(Math.cos(angle) * reach * 10) / 10,
      y: Math.round(Math.sin(angle) * reach * 10) / 10,
    };
  });
