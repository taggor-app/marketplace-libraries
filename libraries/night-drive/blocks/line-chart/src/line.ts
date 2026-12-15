/**
 * The arithmetic of the line chart, pure: the points on a 100 by 100 plot, the area under the
 * line, which point a pointer lands on, which labels fit and the change of the last value. No
 * DOM, so the tests read numbers and strings.
 */
import type { Point, Scale } from "../../../shared/charts";
import { roundTo, shareOf } from "../../../shared/numbers";

/**
 * Where each value sits on the plot.
 *
 * @param values - The series, in order.
 * @param scale - The scale of the y axis.
 * @returns One point per value: x spread evenly from 0 to 100 (50 for a single value), y from 100
 * (the scale's `min`) up to 0 (its `max`), clamped to the plot.
 */
export const plotPoints = (values: readonly number[], scale: Scale): Point[] => {
  return values.map((value, at) => {
    const share = Number.isFinite(value) ? shareOf(value, scale.min, scale.max) : 0;
    return {
      x: values.length < 2 ? 50 : roundTo((at / (values.length - 1)) * 100, 2),
      y: roundTo(100 - share * 100, 2),
    };
  });
};

/**
 * The closed shape under a line, down to the bottom of the plot.
 *
 * @param line - The `d` of the line (`smoothPath`).
 * @param points - The points of the line.
 * @returns The `d` of the area; an empty string without points.
 */
export const areaPath = (line: string, points: readonly Point[]): string => {
  const first = points[0];
  const last = points[points.length - 1];
  if (first === undefined || last === undefined) return "";
  return `${line}L${String(last.x)} 100L${String(first.x)} 100Z`;
};

/**
 * Which points get a label on the x axis, so the labels never crowd.
 *
 * @param count - How many points the series has.
 * @param most - The most labels that fit.
 * @returns The indexes to label, ascending, evenly spaced and always ending on the last point.
 */
export const labelIndexes = (count: number, most = 6): number[] => {
  const step = Math.max(1, Math.ceil(count / Math.max(1, most)));
  const picked: number[] = [];
  for (let at = count - 1; at >= 0; at -= step) picked.unshift(at);
  return picked;
};

/**
 * The change from the point before the last to the last, in percent.
 *
 * @param values - The series.
 * @returns The rounded percentage (negative for a fall); 0 when there is no previous point or it
 * is 0 (no percentage exists).
 */
export const lastChange = (values: readonly number[]): number => {
  const last = values[values.length - 1];
  const before = values[values.length - 2];
  if (last === undefined || before === undefined || before === 0) return 0;
  return Math.round(((last - before) / Math.abs(before)) * 100);
};
