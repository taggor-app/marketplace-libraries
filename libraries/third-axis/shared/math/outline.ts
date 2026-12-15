/**
 * The outline of a body: the rounded rectangle of the content it follows, corner by corner, and
 * the depth it is given. Pure functions, no DOM.
 */

/** The radius of each corner, px: top-left, top-right, bottom-right, bottom-left. */
export type TaRadii = readonly [number, number, number, number];

/** Square corners. */
export const TA_SQUARE: TaRadii = Object.freeze([0, 0, 0, 0]) as TaRadii;

/**
 * One length of a computed `border-radius` as px: a `%` is a share of the box's side.
 *
 * @param text - The computed value's horizontal or vertical part (`12px`, `50%`).
 * @param side - The side a `%` refers to, px.
 */
export const taLength = (text: string, side: number): number => {
  const value = Number.parseFloat(text);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return text.trim().endsWith("%") ? (value / 100) * side : value;
};

/**
 * The radii a box really gets from its computed corner radii. Each corner is a circle of the
 * smaller of its two radii, and all are scaled down together when two of them would overlap on a
 * side, as CSS does: a `999px` radius becomes a pill, `50%` on a square a circle.
 *
 * @param corners - The computed `border-*-radius` of each corner, top-left first, clockwise.
 * @param width - The box's width, px.
 * @param height - The box's height, px.
 */
export const taResolveRadii = (
  corners: readonly [string, string, string, string],
  width: number,
  height: number,
): TaRadii => {
  const raw = corners.map((corner) => {
    const [horizontal = "0", vertical = horizontal] = corner.trim().split(/\s+/);
    return Math.min(taLength(horizontal, width), taLength(vertical, height));
  }) as [number, number, number, number];
  const [tl, tr, br, bl] = raw;
  const fit = (sum: number, side: number): number => (sum > side && sum > 0 ? side / sum : 1);
  const scale = Math.min(
    fit(tl + tr, width),
    fit(bl + br, width),
    fit(tl + bl, height),
    fit(tr + br, height),
  );
  return [tl * scale, tr * scale, br * scale, bl * scale];
};

/**
 * How deep a body is when the page does not say: deeper for larger faces, within bounds, so a
 * button and a card both read as solid.
 *
 * @param width - The face's width, px.
 * @param height - The face's height, px.
 */
export const taAutoThickness = (width: number, height: number): number =>
  Math.round(Math.max(12, Math.min(40, 9 + Math.min(width, height) * 0.16)));

/** The depths a body is drawn with, px. */
export interface TaDepths {
  /** The whole depth. */
  readonly thickness: number;
  /** The band under the face that is shaded as a rounded bevel. */
  readonly bevel: number;
  /** The rounding of the back edge. */
  readonly round: number;
}

/**
 * Splits a thickness into the bevel under the face, the straight wall and the rounded back edge.
 *
 * @param thickness - The whole depth, px.
 * @param bevel - The material's bevel, px.
 */
export const taDepths = (thickness: number, bevel: number): TaDepths => {
  const whole = Math.max(0.5, thickness);
  const band = Math.min(bevel, whole * 0.3);
  return { thickness: whole, bevel: band, round: Math.min(whole * 0.42, 9) };
};

/**
 * The signed distance from a point to a rounded rectangle about the origin: negative inside. The
 * shadow's shader holds the same function.
 *
 * @param x - The point, px from the middle.
 * @param y - The point, px from the middle (down).
 * @param halfWidth - Half the rectangle's width.
 * @param halfHeight - Half the rectangle's height.
 * @param radii - The corners.
 */
export const taDistance = (
  x: number,
  y: number,
  halfWidth: number,
  halfHeight: number,
  radii: TaRadii,
): number => {
  const radius = x > 0 ? (y > 0 ? radii[2] : radii[1]) : y > 0 ? radii[3] : radii[0];
  const qx = Math.abs(x) - halfWidth + radius;
  const qy = Math.abs(y) - halfHeight + radius;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - radius;
};
