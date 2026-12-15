/**
 * A color as the page wrote it, read the way the browser reads it: any CSS color, a `var()` or
 * `currentColor` too, resolved where the component sits (so a custom property set on the page or
 * on an ancestor is found), and brought to red, green and blue.
 */
import { parseColor, type Rgba } from "../core/color";

let swatch: CanvasRenderingContext2D | null | undefined;

/** A computed color the parser does not know (`oklch()`, `lab()`, a wide gamut): painted, and read back. */
const painted = (value: string): Rgba | undefined => {
  if (swatch === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    swatch = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (swatch === null) return undefined;
  swatch.clearRect(0, 0, 1, 1);
  swatch.fillStyle = "#000000";
  swatch.fillStyle = value;
  swatch.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = swatch.getImageData(0, 0, 1, 1).data;
  if (alpha === 0) return undefined;
  // Read back premultiplied by its own alpha: taken off again.
  const share = 255 / alpha;
  return [red * share, green * share, blue * share, alpha / 255].map((channel, index) =>
    index < 3 ? Math.min(255, channel) : channel,
  ) as unknown as Rgba;
};

/**
 * The color `value` stands for inside `root`. Undefined when it is left out, is no color at all
 * (a typo, a `var()` nothing sets) or is fully transparent.
 */
export const readTint = (
  root: ShadowRoot | HTMLElement,
  value: string | undefined,
): Rgba | undefined => {
  const text = value?.trim() ?? "";
  if (text === "") return undefined;
  // As a background: one that turns out to be no color computes to none, where a text color
  // would quietly take its parent's.
  const probe = document.createElement("span");
  probe.hidden = true;
  probe.setAttribute("aria-hidden", "true");
  probe.style.backgroundColor = text;
  // Not a color the browser can parse: nothing was set.
  if (probe.style.backgroundColor === "") return undefined;
  root.append(probe);
  try {
    const computed = getComputedStyle(probe).backgroundColor;
    const color = parseColor(computed) ?? painted(computed);
    return color === undefined || color[3] <= 0 ? undefined : color;
  } finally {
    probe.remove();
  }
};
