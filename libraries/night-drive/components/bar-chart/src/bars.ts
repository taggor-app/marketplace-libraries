/**
 * The arithmetic of the bar chart, pure: how tall each bar is, which one is the tallest and the
 * total. No DOM, so the tests read numbers.
 */
import { roundTo, shareOf } from "../../../shared/numbers";

/**
 * How tall a bar is.
 *
 * @param value - The bar's number.
 * @param max - The top of the scale.
 * @returns A percentage of the plot's height, 0 to 100, with two decimals.
 */
export const barHeight = (value: number, max: number): number =>
  Number.isFinite(value) ? roundTo(shareOf(value, 0, max) * 100, 2) : 0;

/**
 * The tallest bar.
 *
 * @param values - The series.
 * @returns The index of the highest value (the first one on a tie); -1 for an empty series.
 */
export const peakIndex = (values: readonly number[]): number =>
  values.reduce((best, value, at) => (best < 0 || value > (values[best] ?? 0) ? at : best), -1);

/**
 * The sum of the series.
 *
 * @param values - The series.
 * @returns The total, with non-finite values counted as 0.
 */
export const total = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0);
