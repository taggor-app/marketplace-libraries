/**
 * Right-to-left pages. Layout follows the text direction through logical CSS properties; what
 * moves along the x axis multiplies its shift by `--mm-dir` (1, or -1 under `:dir(rtl)`, set in
 * the base styles). These helpers are for the code: the arrow keys and a drag swap sides too.
 */

/**
 * Whether an element sits in right-to-left text.
 *
 * @param element - An element of the component.
 * @returns True when its computed direction is `rtl`.
 */
export const isRtl = (element: Element): boolean => getComputedStyle(element).direction === "rtl";

/**
 * The key of a keyboard event as the widget should read it: in right-to-left text the left arrow
 * moves forward and the right arrow back, so the two swap.
 *
 * @param event - A keydown on an element of the component.
 * @returns The key, with ArrowLeft and ArrowRight swapped when the element is right-to-left.
 */
export const directedKey = (event: KeyboardEvent): string => {
  const target = event.currentTarget;
  if (!(target instanceof Element) || !isRtl(target)) return event.key;
  if (event.key === "ArrowLeft") return "ArrowRight";
  if (event.key === "ArrowRight") return "ArrowLeft";
  return event.key;
};
