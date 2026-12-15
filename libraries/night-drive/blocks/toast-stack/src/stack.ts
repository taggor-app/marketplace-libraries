/**
 * The state of the toast stack, pure: which toasts are up, which one is in front, what
 * leaves when the stack is full and what a drag means. No DOM and no timers, so the tests read
 * lists.
 */

/** The kinds of toast: each has its own icon and color. */
export const KINDS = ["success", "info", "warning"] as const;

/** One of `KINDS`. */
export type Kind = (typeof KINDS)[number];

/** Why a toast left: its time ran out, the close button, a swipe, or a newer toast took its place. */
export const REASONS = ["timeout", "close", "swipe", "overflow"] as const;

/** One of `REASONS`. */
export type Reason = (typeof REASONS)[number];

/** A message the stack can show. */
export interface Message {
  readonly kind: Kind;
  readonly heading: string;
  readonly text?: string | undefined;
}

/** A toast on the stack: a message, its identity and, once it is leaving, why and to which side. */
export interface Toast extends Message {
  /** Unique among the toasts of one component, growing with time. */
  readonly key: number;
  /** Set while the toast plays its exit; it no longer counts for the depth. */
  readonly leaving?: Reason | undefined;
  /** The side a swiped toast leaves by: -1 left, 1 right. */
  readonly side?: -1 | 1 | undefined;
}

/**
 * The stack after a new toast is raised.
 *
 * @param toasts - The stack, newest first.
 * @param toast - The toast to raise.
 * @param max - How many toasts may be up at once (at least 1).
 * @returns A new stack with `toast` in front; the oldest ones beyond `max` are marked as leaving by
 * `overflow` (they stay in the list until their exit ends).
 */
export const raised = (toasts: readonly Toast[], toast: Toast, max: number): Toast[] => {
  let live = 1;
  return [
    toast,
    ...toasts.map((other) => {
      if (other.leaving !== undefined) return other;
      live += 1;
      return live > Math.max(1, max) ? { ...other, leaving: "overflow" as const } : other;
    }),
  ];
};

/**
 * The stack with one toast marked as leaving.
 *
 * @param toasts - The stack, newest first.
 * @param key - The toast that leaves.
 * @param reason - Why it leaves.
 * @param side - For a swipe, the side it leaves by.
 * @returns A new stack; unchanged entries when the key is unknown or already leaving.
 */
export const dismissed = (
  toasts: readonly Toast[],
  key: number,
  reason: Reason,
  side?: -1 | 1,
): Toast[] =>
  toasts.map((toast) =>
    toast.key === key && toast.leaving === undefined ? { ...toast, leaving: reason, side } : toast,
  );

/**
 * How deep each toast sits: 0 is the front one, 1 the one behind it, and so on.
 *
 * @param toasts - The stack, newest first.
 * @returns One depth per toast, in the same order; a leaving toast keeps the depth of the place it
 * leaves (it does not push the others back).
 */
export const depths = (toasts: readonly Toast[]): number[] => {
  let next = 0;
  return toasts.map((toast) => {
    if (toast.leaving !== undefined) return next;
    next += 1;
    return next - 1;
  });
};

/** The share of a toast's width a drag must cover to dismiss it. */
const SWIPE_SHARE = 0.3;

/**
 * Reads a finished drag on a toast.
 *
 * @param dx - How far the pointer moved sideways, in px.
 * @param width - The width of the toast, in px.
 * @returns The side the toast leaves by (-1 left, 1 right), or 0 when the drag was too short (at
 * least 30% of the width, never less than 48 px).
 */
export const swipeSide = (dx: number, width: number): -1 | 0 | 1 => {
  if (Math.abs(dx) < Math.max(48, width * SWIPE_SHARE)) return 0;
  return dx < 0 ? -1 : 1;
};
