/**
 * The arithmetic of the tilt card, pure: how far the card leans for a pointer position
 * and where its glare and its parallax layers go. No DOM, so the tests read numbers.
 */
import { clamp, roundTo } from "../../../shared/numbers";

/** The built-in drawings of the card. */
export const ARTS = ["peaks", "orbit", "waves", "layers"] as const;

/** One of `ARTS`. */
export type Art = (typeof ARTS)[number];

/** The most the card leans on each axis, in degrees. */
export const MAX_TILT = 11;

/** The pose of the card for one pointer position. */
export interface Tilt {
  /** Rotation around the x axis, in degrees: positive leans the top edge away. */
  readonly rx: number;
  /** Rotation around the y axis, in degrees: positive leans the right edge away. */
  readonly ry: number;
  /** Where the pointer is from the center, from -1 (left, top) to 1 (right, bottom). */
  readonly px: number;
  readonly py: number;
  /** Where the glare sits, in percent of the card's box. */
  readonly mx: number;
  readonly my: number;
}

/** The card at rest: flat, with the glare in the middle. */
export const FLAT: Tilt = { rx: 0, ry: 0, px: 0, py: 0, mx: 50, my: 50 };

/** Two decimals. */
const round = (value: number): number => roundTo(value, 2);

/**
 * The pose of the card for a pointer position: the side under the pointer leans away, as if
 * pressed.
 *
 * @param clientX - The pointer's x in the viewport.
 * @param clientY - The pointer's y in the viewport.
 * @param box - The card's resting box in the viewport.
 * @param max - The lean at the edge, in degrees.
 * @returns The pose, clamped to the box; `FLAT` when the box has no area.
 */
export const tiltOf = (
  clientX: number,
  clientY: number,
  box: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  },
  max = MAX_TILT,
): Tilt => {
  if (!(box.width > 0) || !(box.height > 0)) return FLAT;
  const px = clamp(((clientX - box.left) / box.width) * 2 - 1, -1, 1);
  const py = clamp(((clientY - box.top) / box.height) * 2 - 1, -1, 1);
  return {
    rx: round(-py * max),
    ry: round(px * max),
    px: round(px),
    py: round(py),
    mx: Math.round((px + 1) * 50),
    my: Math.round((py + 1) * 50),
  };
};

/**
 * The CSS variables that carry a pose to the card's styles.
 *
 * @param tilt - The pose.
 * @returns Variable names and values, ready for `style.setProperty`.
 */
export const tiltVars = (tilt: Tilt): [name: string, value: string][] => [
  ["--rx", `${String(tilt.rx)}deg`],
  ["--ry", `${String(tilt.ry)}deg`],
  ["--px", String(tilt.px)],
  ["--py", String(tilt.py)],
  ["--mx", `${String(tilt.mx)}%`],
  ["--my", `${String(tilt.my)}%`],
];
