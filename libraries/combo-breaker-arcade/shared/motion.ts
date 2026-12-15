/**
 * Motion helpers: whether the visitor asked for less motion, and whether an element is on screen.
 * Every helper rests on the final state where the browser lacks the API or the visitor asked for
 * less motion, so nothing a visitor needs ever depends on an animation.
 */
import type { RefObject } from "preact";
import { useEffect, useState } from "preact/hooks";

/** Whether the visitor asked for less motion (false where `matchMedia` does not exist). */
export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Whether the element is on screen right now, for motion that loops (the skeleton's stripes): it runs
 * only while this is true. False under reduced motion and where no `IntersectionObserver` exists,
 * so a loop never starts there.
 *
 * @param target - The element to watch (the component's root).
 * @returns Whether any part of the element is in the viewport.
 */
export const useVisible = (target: RefObject<Element>): boolean => {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = target.current;
    if (element === null || typeof IntersectionObserver === "undefined" || prefersReducedMotion())
      return;
    const watcher = new IntersectionObserver((entries) => {
      setVisible(entries.some((entry) => entry.isIntersecting));
    });
    watcher.observe(element);
    return () => {
      watcher.disconnect();
    };
  }, [target]);
  return visible;
};
