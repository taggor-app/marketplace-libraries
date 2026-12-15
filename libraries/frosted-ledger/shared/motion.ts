/**
 * Motion helpers: whether the visitor asked for less motion, whether an element is on screen, and
 * where the pointer is inside an element. Every helper rests on the final state where the browser
 * lacks the API or the visitor asked for less motion, so nothing a visitor needs ever depends on an
 * animation.
 */
import type { RefObject } from "preact";
import { useEffect, useState } from "preact/hooks";

/** Whether the visitor asked for less motion (false where `matchMedia` does not exist). */
export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Whether the element is on screen right now, for motion that loops (a shimmer): it runs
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
