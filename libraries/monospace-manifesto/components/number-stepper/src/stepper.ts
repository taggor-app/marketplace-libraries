/**
 * The arithmetic of the number stepper, pure: the grid of values, a move of some steps
 * and whether it hit a limit, what a key does and how fast a held button repeats. No DOM, so the
 * tests read numbers.
 */
import { snap } from "../../../shared/numbers";

/** The result of a move: the new value and whether a limit stopped it. */
export interface Move {
  readonly value: number;
  /** True when the value could not move at all: it was already at the limit on that side. */
  readonly hit: boolean;
}

/**
 * The value some steps away.
 *
 * @param value - The current value.
 * @param steps - How many steps to move: positive up, negative down.
 * @param min - The lowest value.
 * @param max - The highest value.
 * @param step - Distance between two values.
 * @returns The value after the move, kept on the grid and in the range, and `hit` when it did not
 * change.
 */
export const moveBy = (
  value: number,
  steps: number,
  min: number,
  max: number,
  step: number,
): Move => {
  const next = snap(value + steps * (step > 0 ? step : 1), min, max, step);
  return { value: next, hit: next === value };
};

/**
 * How many steps a key moves, by the spinbutton pattern.
 *
 * @param key - The `key` of a keydown.
 * @returns 1 and -1 for the up and down arrows, 10 and -10 for Page Up and Page Down, positive and
 * negative infinity for End and Home (the limits), or `undefined` for a key the stepper does not
 * handle.
 */
export const keySteps = (key: string): number | undefined => {
  const steps: Readonly<Record<string, number>> = {
    ArrowUp: 1,
    ArrowDown: -1,
    PageUp: 10,
    PageDown: -10,
    End: Number.POSITIVE_INFINITY,
    Home: Number.NEGATIVE_INFINITY,
  };
  return steps[key];
};

/**
 * How long a held button waits before its next repeat: a pause first, then faster and faster.
 *
 * @param repeats - How many repeats already happened in this hold.
 * @returns Milliseconds: 420 before the first repeat, then from 120 down to 45.
 */
export const repeatDelay = (repeats: number): number =>
  repeats <= 0 ? 420 : Math.max(45, 120 - (repeats - 1) * 9);
