/**
 * When a component counts as seen by the visitor, for what it tracks or asks Taggor for (a funnel's
 * first step, a poll's votes), not for motion: nothing on screen waits on it.
 */
import type { RefObject } from "preact";
import { useEffect, useState } from "preact/hooks";

/**
 * Whether the element has been on screen: false until a quarter of it is visible, then true for
 * good. True from the start where no `IntersectionObserver` exists.
 *
 * @param target - The element to watch (the component's root).
 * @returns Whether the visitor has seen it.
 */
export const useViewed = (target: RefObject<Element>): boolean => {
  const [viewed, setViewed] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const element = target.current;
    if (viewed || element === null) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setViewed(true);
        watcher.disconnect();
      },
      { threshold: 0.25 },
    );
    watcher.observe(element);
    return () => {
      watcher.disconnect();
    };
  }, [viewed, target]);
  return viewed;
};
