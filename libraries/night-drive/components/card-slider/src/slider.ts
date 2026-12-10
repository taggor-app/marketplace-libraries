/**
 * The arithmetic of the card slider, pure: where the track sits while it is dragged,
 * which card a release snaps to, how far each card is from the center and where a key goes. No
 * DOM, so the tests read numbers.
 */
import { clampIndex } from "../../../shared/numbers";

/** How far past an end the track may be pulled, in cards. */
const OVERPULL = 0.3;

/** The share of a card a drag must cover to move at all. */
const SNAP_SHARE = 0.15;

/** How many cards away the depth effect stops growing. */
const DEPTH_REACH = 2;

/**
 * Where the track sits during a drag, in cards (1.5 is half way between the second and the third).
 *
 * @param index - The card at the center before the drag.
 * @param dx - How far the pointer moved, in px (negative to the left, which brings the next card).
 * @param step - The distance between two card centers, in px.
 * @param count - How many cards there are.
 * @returns The position, held within a third of a card past either end; `index` when `step` is not
 * a positive number (nothing measured).
 */
export const dragPosition = (index: number, dx: number, step: number, count: number): number => {
  if (!(step > 0)) return index;
  return Math.min(count - 1 + OVERPULL, Math.max(-OVERPULL, index - dx / step));
};

/**
 * The card a finished drag snaps to.
 *
 * @param index - The card at the center before the drag.
 * @param dx - How far the pointer moved, in px.
 * @param step - The distance between two card centers, in px.
 * @param count - How many cards there are.
 * @returns The new center card: unchanged for a short drag (under 15% of a card), otherwise at
 * least one card in the drag's direction, clamped to the ends.
 */
export const snapIndex = (index: number, dx: number, step: number, count: number): number => {
  if (!(step > 0)) return clampIndex(index, count);
  const moved = -dx / step;
  if (Math.abs(moved) < SNAP_SHARE) return clampIndex(index, count);
  const cards = Math.max(1, Math.round(Math.abs(moved)));
  return clampIndex(index + Math.sign(moved) * cards, count);
};

/**
 * How far a card is from the center, for the depth effect.
 *
 * @param card - The card's index.
 * @param position - Where the track sits, in cards.
 * @returns `side`: the signed distance, held within two cards (negative to the left of the
 * center); `away`: its absolute value. Both with three decimals.
 */
export const depthOf = (card: number, position: number): { side: number; away: number } => {
  const raw = Math.min(DEPTH_REACH, Math.max(-DEPTH_REACH, card - position));
  const side = Math.round(raw * 1000) / 1000;
  return { side, away: Math.abs(side) };
};
