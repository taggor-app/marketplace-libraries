/**
 * The arithmetic of the side drawer, pure: the sides it slides from and how a drag reads. No DOM,
 * so the tests read values.
 */

/** The edges a drawer slides from: the end and the start of a line (they follow the reading
 * direction), or the bottom of the screen. */
export const SIDES = ["end", "start", "bottom"] as const;

/** One of `SIDES`. */
export type Side = (typeof SIDES)[number];

/** The share of the drawer's size a drag must cover toward its edge to close it. */
const CLOSE_SHARE = 0.3;

/**
 * How far a drag has pushed the drawer back toward its edge.
 *
 * @param side - The edge the drawer slides from.
 * @param dx - The pointer's move across, in px (positive to the right).
 * @param dy - The pointer's move down, in px.
 * @param dir - 1 left to right, -1 right to left.
 * @returns The distance toward the edge, in px, never below 0 (a drag away from it does nothing).
 */
export const pushBack = (side: Side, dx: number, dy: number, dir: 1 | -1): number => {
  const toward = side === "bottom" ? dy : side === "end" ? dx * dir : -dx * dir;
  return Math.max(0, toward);
};

/**
 * Whether a drag that let go closes the drawer.
 *
 * @param distance - How far it was pushed toward its edge (`pushBack`).
 * @param size - The drawer's size along that axis, in px.
 * @returns True past `CLOSE_SHARE` of the size.
 */
export const closesAt = (distance: number, size: number): boolean =>
  size > 0 && distance >= size * CLOSE_SHARE;
