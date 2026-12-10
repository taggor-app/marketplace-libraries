/**
 * Motion helpers: when an entrance may play, whether a loop may run, and numbers that ease
 * instead of jumping. Every helper rests on the final state where the browser lacks the API or
 * the visitor asked for less motion, so nothing a visitor needs ever depends on an animation.
 */
import type { RefObject } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

/** Whether the visitor asked for less motion (false where `matchMedia` does not exist). */
export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Whether the element has been on screen: false until a quarter of it is visible, then true for
 * good. True from the start under reduced motion or where no `IntersectionObserver` exists.
 *
 * @param target - The element to watch (the component's root).
 * @returns Whether the entrance may play.
 */
export const useSeen = (target: RefObject<Element>): boolean => {
  const [seen, setSeen] = useState(
    () => typeof IntersectionObserver === "undefined" || prefersReducedMotion(),
  );
  useEffect(() => {
    const element = target.current;
    if (seen || element === null) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setSeen(true);
        watcher.disconnect();
      },
      { threshold: 0.25 },
    );
    watcher.observe(element);
    return () => {
      watcher.disconnect();
    };
  }, [seen, target]);
  return seen;
};

/**
 * Whether the element is on screen right now, for motion that loops (a marquee, an orbit): it runs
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

/**
 * A number that eases to its target (ease-out, on animation frames) instead of jumping.
 *
 * @param target - The value to reach.
 * @param ms - How long a change takes.
 * @returns The current value: `target` at once under reduced motion or without
 * `requestAnimationFrame`.
 */
export const useTween = (target: number, ms = 1100): number => {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    if (typeof requestAnimationFrame !== "function" || prefersReducedMotion()) {
      from.current = target;
      setValue(target);
      return;
    }
    let frame = 0;
    let began = 0;
    const tick = (now: number) => {
      if (began === 0) began = now;
      const progress = Math.min(1, (now - began) / ms);
      const next = start + (target - start) * (1 - (1 - progress) ** 4);
      from.current = next;
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target, ms]);
  return value;
};

/**
 * Makes a light follow the pointer inside the element that handles the event: writes where the
 * pointer is, in px from the element's corner, to its `--mx` and `--my`. No render: the styles
 * read the two variables.
 *
 * @param event - A pointer event; its `currentTarget` gets the variables.
 */
export const followLight = (event: PointerEvent | MouseEvent): void => {
  const element = event.currentTarget as HTMLElement;
  const box = element.getBoundingClientRect();
  element.style.setProperty("--mx", `${String(Math.round(event.clientX - box.left))}px`);
  element.style.setProperty("--my", `${String(Math.round(event.clientY - box.top))}px`);
};

/** Where the pointer is inside an element, in percent of its box, and how far from its center. */
export interface PointerSpot {
  /** Horizontal position, 0 (left edge) to 100 (right edge). */
  readonly x: number;
  /** Vertical position, 0 (top edge) to 100 (bottom edge). */
  readonly y: number;
  /** Horizontal offset from the center, -1 (left edge) to 1 (right edge). */
  readonly dx: number;
  /** Vertical offset from the center, -1 (top edge) to 1 (bottom edge). */
  readonly dy: number;
}

/**
 * Where a pointer event landed inside the element that handles it, for a light that follows the
 * pointer or a surface that leans toward it.
 *
 * @param event - A pointer event; its `currentTarget` is the element measured.
 * @returns The spot, or `undefined` for an element with no size.
 */
export const pointerSpot = (event: PointerEvent | MouseEvent): PointerSpot | undefined => {
  const box = (event.currentTarget as Element).getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return undefined;
  const fx = (event.clientX - box.left) / box.width;
  const fy = (event.clientY - box.top) / box.height;
  const unit = (value: number) => Math.max(-1, Math.min(1, value * 2 - 1));
  return { x: Math.round(fx * 100), y: Math.round(fy * 100), dx: unit(fx), dy: unit(fy) };
};
