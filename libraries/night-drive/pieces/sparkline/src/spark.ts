/**
 * The arithmetic of the sparkline, pure: resampling a series to a fixed number of points (so one
 * line can bend into another), turning samples into heights, blending two shapes and drawing the
 * curve. No DOM, so the tests read values.
 */
import { smoothPath } from "../../../shared/charts";
import { roundTo } from "../../../shared/numbers";

/** How many samples every sparkline is drawn with. */
export const SAMPLES = 24;

/**
 * A series stretched or squeezed to `count` evenly spaced samples (linear between neighbours).
 *
 * @param points - The series; non-finite numbers are dropped.
 * @param count - How many samples to return (at least 2).
 * @returns `count` numbers; a flat line of zeros for an empty series, of the value for a single one.
 */
export const resample = (points: readonly number[], count = SAMPLES): number[] => {
  const clean = points.filter((point) => Number.isFinite(point));
  const size = Math.max(2, count);
  return Array.from({ length: size }, (_, at) => {
    const position = (at / (size - 1)) * Math.max(0, clean.length - 1);
    const low = clean[Math.floor(position)] ?? 0;
    const high = clean[Math.ceil(position)] ?? low;
    return low + (high - low) * (position - Math.floor(position));
  });
};

/**
 * A series scaled to the height of the sparkline's box.
 *
 * @param samples - The series.
 * @returns One y per sample, from 100 (the lowest value) up to 0 (the highest), with two decimals;
 * a flat series sits in the middle (50).
 */
export const toHeights = (samples: readonly number[]): number[] => {
  const low = Math.min(...samples);
  const high = Math.max(...samples);
  return samples.map((sample) =>
    high > low ? roundTo(100 - ((sample - low) / (high - low)) * 100, 2) : 50,
  );
};

/**
 * A line part of the way from one shape to another.
 *
 * @param from - The heights the morph starts from.
 * @param to - The heights it ends on.
 * @param progress - 0 (all `from`) to 1 (all `to`).
 * @returns One height per sample of `to`; a sample `from` lacks starts at its end value.
 */
export const blend = (from: readonly number[], to: readonly number[], progress: number): number[] =>
  to.map((end, at) => roundTo((from[at] ?? end) + (end - (from[at] ?? end)) * progress, 2));

/**
 * The line through the heights, as SVG path data on a view box 100 wide.
 *
 * @param heights - One height per sample, from 0 (top) to 100 (bottom).
 * @returns A smooth path from the left edge to the right edge, empty without heights.
 */
export const sparkPath = (heights: readonly number[]): string => {
  const step = heights.length < 2 ? 100 : 100 / (heights.length - 1);
  return smoothPath(heights.map((height, at) => ({ x: roundTo(at * step, 2), y: height })));
};

/**
 * The height of the drawn line at a place across it, so a marker sits on the line.
 *
 * @param heights - The heights the line is drawn through, evenly spaced.
 * @param ratio - The place: 0 (left edge) to 1 (right edge).
 * @returns The height there, linear between samples; 50 without heights.
 */
export const heightAt = (heights: readonly number[], ratio: number): number => {
  if (heights.length === 0) return 50;
  const position = Math.min(1, Math.max(0, ratio)) * (heights.length - 1);
  const low = heights[Math.floor(position)] ?? 50;
  const high = heights[Math.ceil(position)] ?? low;
  return roundTo(low + (high - low) * (position - Math.floor(position)), 2);
};
