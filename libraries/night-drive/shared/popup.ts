/**
 * A popup that floats over the page: the list of a select, a menu, a tooltip. The popup is a
 * `popover` element, so the browser draws it in the top layer: nothing on the page covers it and
 * no ancestor clips it. This module opens it, places it next to its anchor and keeps it there
 * while the page scrolls or resizes.
 *
 * The element gets `popover="manual"` and the class `nd-pop` (plus `open` while shown); the
 * component closes it itself (Escape, a press outside, a choice).
 */
import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

import { css } from "./css";
import { clamp } from "./numbers";

/** How far the popup stays from the edges of the window, in pixels. */
const MARGIN = 8;

/** Where a popup sits along its anchor: at its start, centered on it, or at its end. */
export type PopupAlign = "start" | "center" | "end";

/** How a popup is placed. */
export interface PopupOptions {
  /** Whether the popup takes the width of its anchor (a select) or its own (a menu, a tooltip). */
  readonly match?: boolean;
  readonly align?: PopupAlign;
  /** The space between the anchor and the popup, in pixels. */
  readonly gap?: number;
  /**
   * Which side is tried first: below or above the anchor, or before or after it in the reading
   * direction (`start`, `end`). The popup takes the opposite side when this one has no room, and
   * a side popup with room on neither side goes above or below. Beside the anchor, `align` is
   * ignored: the popup is centered on it.
   */
  readonly side?: PopupSide;
}

/** The side of its anchor a popup prefers. */
export type PopupSide = "below" | "above" | "start" | "end";

/** Where a popup ended up: the physical side of its anchor. */
export type PlacedSide = "below" | "above" | "left" | "right";

/** A box on the screen: an anchor or a popup. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Where a popup goes, pure.
 *
 * @param anchor - The anchor's box in the window.
 * @param popup - The popup's size (its `left` and `top` are ignored).
 * @param view - The window's width and height.
 * @param options - How the popup is placed; `rtl` mirrors `start` and `end`.
 * @returns The popup's left and top in the window, its width, and the side it sits on.
 */
export const placePopup = (
  anchor: Box,
  popup: Box,
  view: { readonly width: number; readonly height: number },
  options: PopupOptions & { readonly rtl?: boolean } = {},
): { x: number; y: number; width: number; side: PlacedSide } => {
  const { match = false, align = "start", gap = 6, side = "below", rtl = false } = options;
  const width = match ? anchor.width : popup.width;

  if (side === "start" || side === "end") {
    const roomLeft = anchor.left - gap - MARGIN;
    const roomRight = view.width - (anchor.left + anchor.width) - gap - MARGIN;
    const left = takesFirst((side === "start") !== rtl, width, roomLeft, roomRight);
    // Too wide for either side: the popup goes above (or below) the anchor instead.
    if (width <= (left ? roomLeft : roomRight)) {
      return {
        x: left ? anchor.left - gap - width : anchor.left + anchor.width + gap,
        y: clamp(
          anchor.top + (anchor.height - popup.height) / 2,
          MARGIN,
          Math.max(MARGIN, view.height - popup.height - MARGIN),
        ),
        width,
        side: left ? "left" : "right",
      };
    }
  }

  const roomBelow = view.height - (anchor.top + anchor.height) - gap - MARGIN;
  const roomAbove = anchor.top - gap - MARGIN;
  const above = takesFirst(side !== "below", popup.height, roomAbove, roomBelow);
  const atLeft = align === "center" ? false : (align === "start") !== rtl;
  const wanted =
    align === "center"
      ? anchor.left + (anchor.width - width) / 2
      : atLeft
        ? anchor.left
        : anchor.left + anchor.width - width;
  return {
    x: clamp(wanted, MARGIN, Math.max(MARGIN, view.width - width - MARGIN)),
    y: above ? anchor.top - gap - popup.height : anchor.top + anchor.height + gap,
    width,
    side: above ? "above" : "below",
  };
};

/**
 * Whether a popup takes the first of two opposite sides.
 *
 * @param prefersFirst - Whether the first side is the one asked for.
 * @param size - The popup's size across the two sides.
 * @param roomFirst - The room on the first side.
 * @param roomSecond - The room on the second side.
 * @returns The side asked for, unless the popup does not fit there and the other has more room.
 */
const takesFirst = (
  prefersFirst: boolean,
  size: number,
  roomFirst: number,
  roomSecond: number,
): boolean =>
  prefersFirst
    ? size <= roomFirst || roomFirst >= roomSecond
    : size > roomSecond && roomFirst > roomSecond;

/** Shows or hides a popover element where the browser has popovers; elsewhere the class does it. */
export const setShown = (popup: HTMLElement, shown: boolean): void => {
  if (typeof popup.showPopover !== "function") return;
  try {
    if (popup.matches(":popover-open") !== shown) popup.togglePopover(shown);
  } catch {
    // A browser without `:popover-open`: the `open` class alone shows the popup.
  }
};

/**
 * Keeps a popup open next to its anchor.
 *
 * @param anchor - What the popup hangs from.
 * @param popup - The popup: an element with `popover="manual"` and the class `nd-pop`.
 * @param open - Whether the popup shows.
 * @param options - How it is placed.
 */
export const usePopup = (
  anchor: RefObject<HTMLElement>,
  popup: RefObject<HTMLElement>,
  open: boolean,
  options: PopupOptions = {},
): void => {
  useEffect(() => {
    const box = popup.current;
    const from = anchor.current;
    if (!open || box === null || from === null) return;
    setShown(box, true);
    const place = () => {
      const spot = placePopup(
        from.getBoundingClientRect(),
        { left: 0, top: 0, width: box.offsetWidth, height: box.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
        { ...options, rtl: getComputedStyle(from).direction === "rtl" },
      );
      box.style.setProperty("--x", `${String(Math.round(spot.x))}px`);
      box.style.setProperty("--y", `${String(Math.round(spot.y))}px`);
      if (options.match === true) box.style.setProperty("--w", `${String(spot.width)}px`);
      for (const placed of ["above", "left", "right"] as const) {
        box.classList.toggle(placed, spot.side === placed);
      }
    };
    place();
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
      setShown(box, false);
    };
  }, [open]);
};

/**
 * Closes a popup on a press outside of the component.
 *
 * @param root - The component's root element: a press inside it is not outside.
 * @param open - Whether the popup shows.
 * @param close - What closes it.
 */
export const usePressOutside = (
  root: RefObject<HTMLElement>,
  open: boolean,
  close: () => void,
): void => {
  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      const inside = root.current !== null && event.composedPath().includes(root.current);
      if (!inside) close();
    };
    document.addEventListener("pointerdown", onPress, true);
    return () => {
      document.removeEventListener("pointerdown", onPress, true);
    };
  }, [open]);
};

/**
 * The rules of `.nd-pop`: where the popup sits and how it comes in; and of `.nd-sheet`, the
 * surface of a popup that holds a list or a panel.
 */
export const popupStyles = css`
  .nd-pop {
    position: fixed;
    inset: auto;
    top: var(--y, 0);
    left: var(--x, 0);
    width: var(--w, max-content);
    max-width: calc(100vw - 16px);
    margin: 0;
    border: 0;
    overflow: visible;
    transform-origin: 50% 0;
  }
  .nd-pop.above {
    transform-origin: 50% 100%;
  }
  .nd-pop.left {
    transform-origin: 100% 50%;
  }
  .nd-pop.right {
    transform-origin: 0 50%;
  }
  /* The surface of a popup that holds a list or a panel: opaque, raised over the page. */
  .nd-sheet {
    color: var(--g-ink);
    background-color: light-dark(#ffffff, #2e2b26);
    border-radius: var(--g-r2);
    box-shadow:
      inset 0 0 0 1px var(--g-line),
      var(--g-shadow),
      0 24px 48px -20px color-mix(in oklab, #000000 40%, transparent);
  }
  .nd-pop:not(.open) {
    display: none;
  }
  .nd-pop.open {
    animation: nd-pop 0.42s var(--g-spring);
  }
  @keyframes nd-pop {
    from {
      opacity: 0;
      transform: translateY(-6px) scale(0.96);
    }
  }
  .nd-pop.above.open {
    animation-name: nd-pop-up;
  }
  .nd-pop.left.open {
    animation-name: nd-pop-left;
  }
  .nd-pop.right.open {
    animation-name: nd-pop-right;
  }
  @keyframes nd-pop-up {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.96);
    }
  }
  @keyframes nd-pop-left {
    from {
      opacity: 0;
      transform: translateX(6px) scale(0.96);
    }
  }
  @keyframes nd-pop-right {
    from {
      opacity: 0;
      transform: translateX(-6px) scale(0.96);
    }
  }
`;
