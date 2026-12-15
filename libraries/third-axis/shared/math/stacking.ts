/**
 * The order the browser paints the content in, worked out the way CSS does: by stacking context,
 * by `z-index`, by whether a box is positioned, and by the order of the tree. The light laid over
 * each box of the content is stacked in the same order, and cut where a box painted later covers
 * it, so what is on top in the page stays on top once it has depth. Pure functions, no DOM.
 */
import type { TaRadii } from "./outline";

/**
 * Where a box is painted, as numbers compared one by one from the first: a lower list is painted
 * earlier, so it lies under a higher one.
 */
export type TaPaintOrder = readonly number[];

/** What decides where a box is painted. */
export interface TaStacked {
  /** Whether its `position` is anything but static. */
  readonly positioned: boolean;
  /** Its `z-index`, when it has one that applies (it is positioned, or a flex or grid item). */
  readonly z: number | undefined;
  /** Whether it forms a stacking context: it is painted whole, with everything inside it. */
  readonly context: boolean;
  /** Its place in the tree, counted in the order the tree is read. */
  readonly index: number;
}

/** The orders a walk carries down the tree. */
export interface TaPaintScope {
  /** The order of the nearest stacking context above. */
  readonly stack: TaPaintOrder;
  /** The order boxes in the normal flow are painted under: that context, or a positioned box. */
  readonly flow: TaPaintOrder;
}

/** The scope of the content's outermost box. */
export const TA_PAINT_ROOT: TaPaintScope = Object.freeze({ stack: [], flow: [] });

/** The layers of one stacking context, from the bottom: what each is given as a number. */
const OWN_BOX = -9;
const BELOW = -1;
const IN_FLOW = 0;
const POSITIONED = 1;
const ABOVE = 2;

/**
 * Where a box is painted, and the scope its children are painted in.
 *
 * - A box in the normal flow is painted in the order of the tree, over the boxes before it.
 * - A positioned box, or one that forms a stacking context, is painted over the normal flow of
 *   the context it belongs to: under it with a negative `z-index`, over the rest with a positive
 *   one, and in the order of the tree among equals.
 * - What is inside a stacking context never leaves it. What is inside a positioned box that forms
 *   none is painted with it, except its own positioned descendants, which take their place in the
 *   context above.
 *
 * @param scope - The scope the box is in.
 * @param box - What decides where it is painted.
 */
export const taPaintOrder = (
  scope: TaPaintScope,
  box: TaStacked,
): { own: TaPaintOrder; inside: TaPaintScope } => {
  if (!box.context && !box.positioned) {
    return { own: [...scope.flow, IN_FLOW, 0, box.index], inside: scope };
  }
  const z = box.z ?? 0;
  const place = [...scope.stack, z < 0 ? BELOW : z > 0 ? ABOVE : POSITIONED, z, box.index];
  return {
    own: [...place, OWN_BOX],
    inside: { stack: box.context ? place : scope.stack, flow: place },
  };
};

/**
 * Compares two places in the paint order.
 *
 * @returns Negative when `a` is painted before `b` (under it), positive when after.
 */
export const taComparePaint = (a: TaPaintOrder, b: TaPaintOrder): number => {
  const shared = Math.min(a.length, b.length);
  for (let at = 0; at < shared; at++) {
    const difference = (a[at] ?? 0) - (b[at] ?? 0);
    if (difference !== 0) return difference;
  }
  return a.length - b.length;
};

/**
 * The corners of a computed `clip-path: polygon(…)`, in the box's own px.
 *
 * @param text - The computed `clip-path`.
 * @param width - The box's width, px.
 * @param height - The box's height, px.
 * @returns The corners, or `undefined` for any other kind of path.
 */
export const taReadPolygon = (
  text: string,
  width: number,
  height: number,
): { x: number; y: number }[] | undefined => {
  const match = /^polygon\((?:(?:nonzero|evenodd)\s*,\s*)?(.*)\)$/s.exec(text.trim());
  if (match === null) return undefined;
  const points: { x: number; y: number }[] = [];
  for (const pair of (match[1] ?? "").split(",")) {
    const [x, y] = pair.trim().split(/\s+/);
    const length = (token: string | undefined, side: number): number => {
      const value = Number.parseFloat(token ?? "");
      if (!Number.isFinite(value)) return Number.NaN;
      return (token ?? "").endsWith("%") ? (value / 100) * side : value;
    };
    const point = { x: length(x, width), y: length(y, height) };
    if (Number.isNaN(point.x) || Number.isNaN(point.y)) return undefined;
    points.push(point);
  }
  return points.length >= 3 ? points : undefined;
};

/** The outline of something that covers part of a light: a rounded box, or a polygon. */
export interface TaCover {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radii: TaRadii;
  /** Its corners when a polygon cuts it, px from its own top-left corner. */
  readonly polygon: readonly { readonly x: number; readonly y: number }[] | undefined;
}

const n = (value: number): string => String(Math.round(value * 100) / 100);

/**
 * An SVG path of a box with one hole in it, for `clip-path: path(evenodd, …)`: what it clips
 * shows everywhere in the box but under the cover.
 *
 * @param width - The box's width, px.
 * @param height - The box's height, px.
 * @param cover - The cover, px from the box's top-left corner.
 */
export const taHolePath = (width: number, height: number, cover: TaCover): string => {
  const box = `M0 0H${n(width)}V${n(height)}H0Z`;
  const { x, y } = cover;
  if (cover.polygon !== undefined) {
    const corners = cover.polygon.map((point) => `${n(x + point.x)} ${n(y + point.y)}`);
    return `${box}M${corners.join("L")}Z`;
  }
  const [tl, tr, br, bl] = cover.radii;
  const right = x + cover.width;
  const bottom = y + cover.height;
  const arc = (radius: number, toX: number, toY: number): string =>
    radius > 0 ? `A${n(radius)} ${n(radius)} 0 0 1 ${n(toX)} ${n(toY)}` : `L${n(toX)} ${n(toY)}`;
  return (
    `${box}M${n(x + tl)} ${n(y)}H${n(right - tr)}${arc(tr, right, y + tr)}` +
    `V${n(bottom - br)}${arc(br, right - br, bottom)}` +
    `H${n(x + bl)}${arc(bl, x, bottom - bl)}V${n(y + tl)}${arc(tl, x + tl, y)}Z`
  );
};
