/**
 * Timing shared by the components that send something: a spinner that shows long enough to be
 * read.
 */

/** The least time a spinner stays, in ms: an answer that comes at once would only blink. */
export const MIN_BUSY_MS = 700;

/**
 * How much longer the spinner must stay after the answer came.
 *
 * @param startedAt - When the submission started, in ms.
 * @param now - When the answer came, in ms.
 * @returns The ms left to reach `MIN_BUSY_MS`, 0 when the request already took that long.
 */
export const busyLeft = (startedAt: number, now: number): number =>
  Math.max(0, MIN_BUSY_MS - Math.max(0, now - startedAt));
