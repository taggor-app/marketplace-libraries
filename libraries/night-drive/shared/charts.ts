/**
 * Chart helpers shared by the components that draw a series: a readable scale and a curve that
 * never invents a peak. Pure functions, no DOM.
 */
import { clamp, roundTo } from "./numbers";

/** A point of a plot, in the units of its view box. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A scale with round bounds and evenly spaced ticks. */
export interface Scale {
  readonly min: number;
  readonly max: number;
  /** The values of the grid lines, from `min` to `max`. */
  readonly ticks: readonly number[];
}

/**
 * A scale that wraps a series in round numbers.
 *
 * @param values - The series (values that are not finite are skipped).
 * @param lines - About how many steps the scale should have.
 * @returns Bounds on a step of 1, 2, 2.5, 5 or 10 times a power of ten, with one tick per step.
 * An empty or flat series still gets a scale with some height.
 */
export const niceScale = (values: readonly number[], lines = 3): Scale => {
  const finite = values.filter((value) => Number.isFinite(value));
  const low = finite.length === 0 ? 0 : Math.min(...finite);
  const high = finite.length === 0 ? 1 : Math.max(...finite);
  const rough = (high - low || Math.abs(high) || 1) / Math.max(1, lines);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * power >= rough) ?? 10) * power;
  const min = Math.floor(low / step) * step;
  const max = Math.max(Math.ceil(high / step) * step, min + step);
  const count = Math.round((max - min) / step);
  const ticks = Array.from({ length: count + 1 }, (_, at) => roundTo(min + at * step, 2));
  return { min: roundTo(min, 2), max: roundTo(max, 2), ticks };
};

/**
 * A smooth line through points, as SVG path data: a monotone cubic curve, so the line never
 * rises above a peak or dips below a valley of the data.
 *
 * @param points - The points, from left to right.
 * @returns The path (`M… C…`), empty without points.
 */
export const smoothPath = (points: readonly Point[]): string => {
  const first = points[0];
  if (first === undefined) return "";
  const slopes = points.slice(1).map((point, at) => {
    const from = points[at] ?? point;
    return (point.y - from.y) / (point.x - from.x || 1);
  });
  const tangents = points.map((_, at) => {
    const before = slopes[at - 1];
    const after = slopes[at];
    if (before === undefined) return after ?? 0;
    if (after === undefined) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  let path = `M${String(first.x)} ${String(first.y)}`;
  for (let at = 1; at < points.length; at += 1) {
    const from = points[at - 1] ?? first;
    const to = points[at] ?? first;
    const third = (to.x - from.x) / 3;
    const out = roundTo(from.y + (tangents[at - 1] ?? 0) * third, 2);
    const into = roundTo(to.y - (tangents[at] ?? 0) * third, 2);
    path += `C${String(roundTo(from.x + third, 2))} ${String(out)} ${String(roundTo(to.x - third, 2))} ${String(into)} ${String(to.x)} ${String(to.y)}`;
  }
  return path;
};

/**
 * The point a pointer is nearest to.
 *
 * @param ratio - Where the pointer is across the plot, 0 (left edge) to 1 (right edge).
 * @param count - How many points the series has.
 * @returns The index of the nearest point, clamped; 0 for an empty series.
 */
export const nearestIndex = (ratio: number, count: number): number => {
  if (count < 2 || !Number.isFinite(ratio)) return 0;
  return clamp(Math.round(ratio * (count - 1)), 0, count - 1);
};
