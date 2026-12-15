/** Plain geometry for the world: rectangles, rounded corners and border rings, in page pixels. */

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Corner radii, clockwise from the top left: top-left, top-right, bottom-right, bottom-left. */
export type Corners = readonly [number, number, number, number];

/** Widths or flags per side, clockwise from the top: top, right, bottom, left. */
export type Sides<T> = readonly [T, T, T, T];

export const SQUARE: Corners = [0, 0, 0, 0];

/** Something solid: a box that holds it, and whether a point is inside. */
export interface Shape {
  readonly bounds: Rect;
  contains(x: number, y: number): boolean;
  /** A band of whole rows that is inside the shape across its full width, when it has one. */
  readonly solid?: Rect;
  /** A band of whole rows that is outside the shape across this width (a ring's hole). */
  readonly hollow?: Rect;
}

const ratio = (side: number, sum: number) => (sum > 0 ? side / sum : Infinity);

/** Radii as CSS draws them: when two radii on one side add up past it, all shrink together. */
export const fitCorners = (rect: Rect, corners: Corners): Corners => {
  const [tl, tr, br, bl] = corners.map((radius) => Math.max(0, radius)) as unknown as Corners;
  const scale = Math.min(
    1,
    ratio(rect.width, tl + tr),
    ratio(rect.width, bl + br),
    ratio(rect.height, tl + bl),
    ratio(rect.height, tr + br),
  );
  return [tl * scale, tr * scale, br * scale, bl * scale];
};

const inCircle = (x: number, y: number, cx: number, cy: number, radius: number) =>
  (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;

/** Whether a point is inside a box whose corners were already fitted (see `fitCorners`). */
const insideFitted = (x: number, y: number, rect: Rect, corners: Corners): boolean => {
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  if (x < rect.x || y < rect.y || x >= right || y >= bottom) return false;
  const [tl, tr, br, bl] = corners;
  if (x < rect.x + tl && y < rect.y + tl) return inCircle(x, y, rect.x + tl, rect.y + tl, tl);
  if (x >= right - tr && y < rect.y + tr) return inCircle(x, y, right - tr, rect.y + tr, tr);
  if (x >= right - br && y >= bottom - br) return inCircle(x, y, right - br, bottom - br, br);
  if (x < rect.x + bl && y >= bottom - bl) return inCircle(x, y, rect.x + bl, bottom - bl, bl);
  return true;
};

/** Whether a point is inside a box with rounded corners. */
export const insideRounded = (x: number, y: number, rect: Rect, corners: Corners): boolean =>
  insideFitted(x, y, rect, fitCorners(rect, corners));

/** The rows of a rounded box that no corner reaches: inside it across its whole width. */
const straightRows = (rect: Rect, [tl, tr, br, bl]: Corners): Rect | undefined => {
  const top = rect.y + Math.max(tl, tr);
  const bottom = rect.y + rect.height - Math.max(br, bl);
  if (bottom <= top || rect.width <= 0) return undefined;
  return { x: rect.x, y: top, width: rect.width, height: bottom - top };
};

/** The box inside a border: the padding box, with the radii CSS gives its corners. */
export const innerBox = (
  rect: Rect,
  widths: Sides<number>,
  corners: Corners,
): { rect: Rect; corners: Corners } => {
  const [top, right, bottom, left] = widths;
  const [tl, tr, br, bl] = fitCorners(rect, corners);
  return {
    rect: {
      x: rect.x + left,
      y: rect.y + top,
      width: Math.max(0, rect.width - left - right),
      height: Math.max(0, rect.height - top - bottom),
    },
    corners: [
      Math.max(0, tl - Math.max(top, left)),
      Math.max(0, tr - Math.max(top, right)),
      Math.max(0, br - Math.max(bottom, right)),
      Math.max(0, bl - Math.max(bottom, left)),
    ],
  };
};

/** The side of a box a point belongs to, split along the diagonals: 0 top, 1 right, 2 bottom, 3 left. */
export const sideOf = (x: number, y: number, rect: Rect): 0 | 1 | 2 | 3 => {
  const dx = (x - (rect.x + rect.width / 2)) / Math.max(rect.width / 2, 1e-6);
  const dy = (y - (rect.y + rect.height / 2)) / Math.max(rect.height / 2, 1e-6);
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 0 : 2;
  return dx > 0 ? 1 : 3;
};

/** A filled box with rounded corners. */
export const roundedShape = (rect: Rect, corners: Corners = SQUARE): Shape => {
  const fitted = fitCorners(rect, corners);
  const solid = straightRows(rect, fitted);
  return {
    bounds: rect,
    contains: (x, y) => insideFitted(x, y, rect, fitted),
    ...(solid === undefined ? {} : { solid }),
  };
};

/** The ring a border draws, keeping only the sides that are shown. */
export const ringShape = (
  rect: Rect,
  widths: Sides<number>,
  corners: Corners,
  shown: Sides<boolean>,
): Shape => {
  const inner = innerBox(rect, widths, corners);
  const outer = fitCorners(rect, corners);
  const hole = fitCorners(inner.rect, inner.corners);
  const hollow = straightRows(inner.rect, hole);
  return {
    bounds: rect,
    contains: (x, y) =>
      insideFitted(x, y, rect, outer) &&
      !insideFitted(x, y, inner.rect, hole) &&
      shown[sideOf(x, y, rect)],
    ...(hollow === undefined ? {} : { hollow }),
  };
};
