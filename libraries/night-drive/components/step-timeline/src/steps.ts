/**
 * The arithmetic of the step timeline, pure: which step is the current one, the state of
 * each step and where a key takes the current step. No DOM, so the tests read numbers.
 */

/** The state of a step against the current one. */
export type StepState = "done" | "current" | "upcoming";

/**
 * The current step, as a position that exists.
 *
 * @param current - The `current` prop: 1 is the first step; one past the last means every step is
 * done.
 * @param count - How many steps there are.
 * @returns A whole number from 1 to `count + 1` (1 when there is no step or the value is not a
 * number).
 */
export const clampCurrent = (current: number, count: number): number => {
  if (!Number.isFinite(current)) return 1;
  return Math.min(Math.max(1, count + 1), Math.max(1, Math.round(current)));
};

/**
 * The state of the step at a position.
 *
 * @param position - The step's position, from 1.
 * @param current - The current step (as `clampCurrent` returns it).
 * @returns `done` before the current step, `current` on it, `upcoming` after it.
 */
export const stateOf = (position: number, current: number): StepState => {
  if (position < current) return "done";
  return position === current ? "current" : "upcoming";
};

/**
 * The step a key moves to, for a key pressed on a step.
 *
 * @param position - The position of the focused step, from 1.
 * @param key - The `key` of the keyboard event.
 * @param count - How many steps there are.
 * @returns The new position (the arrows stop at the ends, Home and End go to them), or undefined
 * when the key is not one of those.
 */
export const keyTarget = (position: number, key: string, count: number): number | undefined => {
  if (count <= 0) return undefined;
  if (key === "ArrowRight" || key === "ArrowDown") return Math.min(count, position + 1);
  if (key === "ArrowLeft" || key === "ArrowUp") return Math.max(1, position - 1);
  if (key === "Home") return 1;
  if (key === "End") return count;
  return undefined;
};
