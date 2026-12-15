/**
 * The arithmetic of the dial knob, pure: the scale and its grid, the lit ticks, the
 * share a pointer position names and what a key does. No DOM, so the tests read numbers.
 */
import { snap } from "../../../shared/numbers";

/** The degrees the knob turns from the start of the scale to its end. */
export const SWEEP = 270;

/** Where the scale starts, in degrees clockwise from the positive x axis (bottom left). */
export const START = 135;

/** How many ticks ring the knob. */
export const TICKS = 31;

/**
 * How many ticks are lit for a share of the scale.
 *
 * @param share - A share from 0 to 1.
 * @returns From 1 (the first tick marks the start) to `TICKS` (the whole ring).
 */
export const litTicks = (share: number): number =>
  Math.min(TICKS, Math.floor(Math.max(0, share) * (TICKS - 1) + 1e-9) + 1);

/**
 * The share of the scale a pointer position names.
 *
 * @param dx - Pointer x minus the knob's center, in px.
 * @param dy - Pointer y minus the knob's center, in px (down is positive).
 * @returns A share from 0 to 1 along the sweep; in the gap under the knob, the nearer end;
 * `undefined` at the very center, where the angle means nothing.
 */
export const pointerShare = (dx: number, dy: number): number | undefined => {
  if (Math.hypot(dx, dy) < 4) return undefined;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const turned = (((angle - START) % 360) + 360) % 360;
  if (turned <= SWEEP) return turned / SWEEP;
  return turned < SWEEP + (360 - SWEEP) / 2 ? 1 : 0;
};

/**
 * Keeps a drag from jumping across the gap: a move of more than half the scale in one step can
 * only be the pointer crossing under the knob, so the value stays at the end it was near.
 *
 * @param before - The share before the move.
 * @param after - The share the pointer names now.
 * @returns `after`, or the end nearest to `before` when the move would jump.
 */
export const steady = (before: number, after: number): number => {
  if (Math.abs(after - before) <= 0.5) return after;
  return before > 0.5 ? 1 : 0;
};

/**
 * The value a key leads to, by the slider pattern.
 *
 * @param key - The `key` of a keydown.
 * @param value - The current value.
 * @param min - Start of the scale.
 * @param max - End of the scale.
 * @param step - Distance between two values.
 * @returns The next value on the grid (arrows move one step, Page Up and Page Down ten, Home and
 * End go to the ends), or `undefined` for a key the knob does not handle.
 */
export const keyValue = (
  key: string,
  value: number,
  min: number,
  max: number,
  step: number,
): number | undefined => {
  const size = step > 0 ? step : 1;
  const moves: Readonly<Record<string, number>> = {
    ArrowUp: value + size,
    ArrowRight: value + size,
    ArrowDown: value - size,
    ArrowLeft: value - size,
    PageUp: value + size * 10,
    PageDown: value - size * 10,
    Home: min,
    End: max,
  };
  const next = moves[key];
  return next === undefined ? undefined : snap(next, min, max, step);
};
