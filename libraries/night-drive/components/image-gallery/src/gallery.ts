/**
 * The arithmetic of the image gallery, pure: the shape of the thumbnails, moving through the
 * pictures, reading a swipe and where a zoom is centered. No DOM, so the tests read values.
 */

/**
 * The shape the page asks for its thumbnails, as CSS reads it.
 *
 * @param ratio - Width over height, as the page wrote it: `16/9`, `4 / 3`, `1`, `1.5`.
 * @returns The ratio as `width / height` with positive numbers, or `undefined` for anything else
 * (then every picture keeps its own shape).
 */
export const aspectOf = (ratio: string | undefined): string | undefined => {
  const parts = /^\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?)\s*)?$/.exec(ratio ?? "");
  if (parts === null) return undefined;
  const width = Number(parts[1]);
  const height = parts[2] === undefined ? 1 : Number(parts[2]);
  return width > 0 && height > 0 ? `${String(width)} / ${String(height)}` : undefined;
};

/** The share of the stage's width a swipe must cover to move to the next picture. */
const SWIPE_SHARE = 0.15;

/**
 * The picture a step lands on, going round at the ends.
 *
 * @param index - The picture shown.
 * @param step - How many pictures to move: 1 forward, -1 back.
 * @param count - How many pictures there are.
 * @returns The new index, from 0 to `count - 1`; 0 for an empty gallery.
 */
export const stepped = (index: number, step: number, count: number): number =>
  count <= 0 ? 0 : (((index + step) % count) + count) % count;

/**
 * Where a swipe that let go moves the gallery.
 *
 * @param dx - How far the pointer moved across, in px (positive to the right).
 * @param width - The stage's width, in px.
 * @param dir - 1 left to right, -1 right to left.
 * @returns 1 for the next picture, -1 for the one before, 0 for a swipe too short to count.
 */
export const swipeStep = (dx: number, width: number, dir: 1 | -1): -1 | 0 | 1 => {
  if (!(width > 0) || Math.abs(dx) < width * SWIPE_SHARE) return 0;
  // A swipe to the left brings in what comes after, as a page turns.
  return dx * dir < 0 ? 1 : -1;
};

/**
 * The point a zoom is centered on, as a share of the picture's box.
 *
 * @param x - The pointer's x in the viewport.
 * @param y - The pointer's y in the viewport.
 * @param box - The picture's box in the viewport.
 * @returns Percentages from 0 to 100 on each axis; the middle for a box with no size.
 */
export const zoomOrigin = (
  x: number,
  y: number,
  box: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  },
): { x: number; y: number } => {
  if (!(box.width > 0) || !(box.height > 0)) return { x: 50, y: 50 };
  const share = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 100);
  return { x: share((x - box.left) / box.width), y: share((y - box.top) / box.height) };
};
