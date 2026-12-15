/** Plain geometry of the page: rectangles, rounded corners and border rings, in page pixels. */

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

/**
 * Something solid: a box that holds it, whether a point is inside, and the stretches of a row it
 * covers, which is how a grid paints it without asking about every cell.
 */
export interface Shape {
  readonly bounds: Rect;
  contains(x: number, y: number): boolean;
  /**
   * The stretches of the horizontal line at `y` that are inside: pairs of x, from (inclusive) and
   * to (exclusive), added to `out`.
   */
  spans(y: number, out: number[]): void;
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

/** Whether a point is inside a box with rounded corners. */
export const insideRounded = (x: number, y: number, rect: Rect, corners: Corners): boolean => {
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  if (x < rect.x || y < rect.y || x >= right || y >= bottom) return false;
  const [tl, tr, br, bl] = fitCorners(rect, corners);
  if (x < rect.x + tl && y < rect.y + tl) return inCircle(x, y, rect.x + tl, rect.y + tl, tl);
  if (x >= right - tr && y < rect.y + tr) return inCircle(x, y, right - tr, rect.y + tr, tr);
  if (x >= right - br && y >= bottom - br) return inCircle(x, y, right - br, bottom - br, br);
  if (x < rect.x + bl && y >= bottom - bl) return inCircle(x, y, rect.x + bl, bottom - bl, bl);
  return true;
};

/** How far a rounded corner of `radius` pulls the edge in, `away` px from the corner's own side. */
const inset = (radius: number, away: number): number =>
  away >= radius ? 0 : radius - Math.sqrt(Math.max(0, radius ** 2 - (radius - away) ** 2));

/**
 * The stretch of the line at `y` inside a box with rounded corners (already fitted): writes from
 * and to into `out` at `at` and returns true, or returns false when the line misses the box.
 */
const roundedSpan = (
  y: number,
  rect: Rect,
  fitted: Corners,
  out: number[],
  at: number,
): boolean => {
  const bottom = rect.y + rect.height;
  if (y < rect.y || y >= bottom || rect.width <= 0) return false;
  const [tl, tr, br, bl] = fitted;
  const above = y - rect.y;
  const below = bottom - y;
  const from = rect.x + Math.max(inset(tl, above), inset(bl, below));
  const to = rect.x + rect.width - Math.max(inset(tr, above), inset(br, below));
  if (to <= from) return false;
  out[at] = from;
  out[at + 1] = to;
  return true;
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
  return {
    bounds: rect,
    contains: (x, y) => insideRounded(x, y, rect, corners),
    spans: (y, out) => {
      roundedSpan(y, rect, fitted, out, out.length);
    },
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
  const fitted = fitCorners(rect, corners);
  const innerFitted = fitCorners(inner.rect, inner.corners);
  const whole = shown.every(Boolean);
  const outer: number[] = [0, 0];
  const hole: number[] = [0, 0];
  /** Adds the part of a stretch that lies on sides that are shown. */
  const add = (from: number, to: number, y: number, out: number[]) => {
    if (to <= from) return;
    if (whole) {
      out.push(from, to);
      return;
    }
    // The sides meet along the diagonals: a stretch changes side at most where it crosses them.
    const half = Math.max(rect.width / 2, 1e-6);
    const lean = Math.abs((y - (rect.y + rect.height / 2)) / Math.max(rect.height / 2, 1e-6));
    const center = rect.x + rect.width / 2;
    const cuts = [from, center - lean * half, center + lean * half, to];
    for (let i = 0; i < 3; i++) {
      const a = Math.max(from, Math.min(to, cuts[i]!));
      const b = Math.max(from, Math.min(to, cuts[i + 1]!));
      if (b > a && shown[sideOf((a + b) / 2, y, rect)]) out.push(a, b);
    }
  };
  return {
    bounds: rect,
    contains: (x, y) =>
      insideRounded(x, y, rect, corners) &&
      !insideRounded(x, y, inner.rect, inner.corners) &&
      shown[sideOf(x, y, rect)],
    spans: (y, out) => {
      if (!roundedSpan(y, rect, fitted, outer, 0)) return;
      if (!roundedSpan(y, inner.rect, innerFitted, hole, 0)) {
        add(outer[0]!, outer[1]!, y, out);
        return;
      }
      add(outer[0]!, Math.min(hole[0]!, outer[1]!), y, out);
      add(Math.max(hole[1]!, outer[0]!), outer[1]!, y, out);
    },
  };
};
