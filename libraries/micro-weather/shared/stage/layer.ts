/**
 * The layer the station draws the weather on. It sits in the browser's top layer (as a popover),
 * where no ancestor's transform, filter or stacking context can move or cover it: a weather
 * component placed inside a carousel or a card still draws over the whole screen. There it is
 * laid on the page itself, so the browser scrolls it together with what the weather lies on.
 * Browsers without popovers keep it as a layer fixed to the screen.
 */

/** Above every page's own layers, for browsers without a top layer. */
export const LAYER = 2147483000;

/** Every layer starts at the screen's top left corner, with no frame of its own. */
export const LAYER_STYLE = {
  position: "fixed",
  left: "0",
  top: "0",
  right: "auto",
  bottom: "auto",
  margin: "0",
  padding: "0",
  border: "0",
  background: "transparent",
  overflow: "visible",
} as const;

/** A layer element, hidden from assistive technology. */
export const layer = <K extends "canvas" | "div">(
  tag: K,
  className: string,
  style: Partial<CSSStyleDeclaration>,
): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  element.className = className;
  element.setAttribute("aria-hidden", "true");
  Object.assign(element.style, LAYER_STYLE, style);
  return element;
};

/** Whether the layer is in the top layer now. */
export const lifted = (element: HTMLElement): boolean => {
  try {
    return element.matches(":popover-open");
  } catch {
    return false;
  }
};

/**
 * Puts a layer in the top layer. Called again whenever it may have dropped out (moved in the DOM,
 * which closes a popover), it does nothing while the layer is still there.
 */
export const lift = (element: HTMLElement): void => {
  if (typeof element.showPopover !== "function" || !element.isConnected) return;
  element.popover = "manual";
  if (lifted(element)) return;
  try {
    element.showPopover();
  } catch {
    // Not shown yet (a hidden host): it stays a fixed layer until the next check.
  }
};

/** Whether an element (or a shadow root's host) is rendered at all. */
export const shown = (node: Node | null): boolean => {
  const element = node instanceof ShadowRoot ? node.host : node;
  if (!(element instanceof Element) || !element.isConnected) return false;
  if (element.checkVisibility !== undefined) return element.checkVisibility();
  return element.getClientRects().length > 0 || getComputedStyle(element).display === "contents";
};
