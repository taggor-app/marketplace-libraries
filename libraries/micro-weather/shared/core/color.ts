/**
 * Colors as the page shows them, and the one question the weather asks of them: does this stand
 * out from what is behind it? A box, a border or a letter holds snow and sheds rain only when it
 * does; what blends into its background is air.
 */

/** Red, green and blue from 0 to 255, alpha from 0 to 1. */
export type Rgba = readonly [red: number, green: number, blue: number, alpha: number];

export const TRANSPARENT: Rgba = [0, 0, 0, 0];
export const WHITE: Rgba = [255, 255, 255, 1];

/** The WCAG contrast ratio from which something counts as visible. */
export const MIN_CONTRAST = 1.5;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const channel = (text: string): number =>
  text.endsWith("%") ? parseFloat(text) * 2.55 : parseFloat(text);

const alpha = (text: string | undefined): number =>
  text === undefined ? 1 : text.endsWith("%") ? parseFloat(text) / 100 : parseFloat(text);

const finish = (values: readonly number[]): Rgba | undefined => {
  const [red, green, blue, opacity] = values;
  if (red === undefined || green === undefined || blue === undefined || opacity === undefined) {
    return undefined;
  }
  if ([red, green, blue, opacity].some(Number.isNaN)) return undefined;
  return [clamp(red, 0, 255), clamp(green, 0, 255), clamp(blue, 0, 255), clamp(opacity, 0, 1)];
};

/**
 * Reads the color forms a browser's computed style gives (`rgb()`, `rgba()`, `color(srgb …)`,
 * `transparent`) and hex. Anything else is undefined.
 */
export const parseColor = (value: string): Rgba | undefined => {
  const text = value.trim().toLowerCase();
  if (text === "transparent") return TRANSPARENT;

  const hex = /^#([0-9a-f]+)$/.exec(text)?.[1];
  if (hex !== undefined) {
    if (![3, 4, 6, 8].includes(hex.length)) return undefined;
    const full = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join("") : hex;
    const byte = (at: number) => parseInt(full.slice(at, at + 2), 16);
    return finish([byte(0), byte(2), byte(4), full.length === 8 ? byte(6) / 255 : 1]);
  }

  const rgb = /^rgba?\((.*)\)$/.exec(text)?.[1];
  if (rgb !== undefined) {
    const parts = rgb.split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3 || parts.length > 4) return undefined;
    const [red = "", green = "", blue = "", opacity] = parts;
    return finish([channel(red), channel(green), channel(blue), alpha(opacity)]);
  }

  const srgb = /^color\(srgb\s+(.*)\)$/.exec(text)?.[1];
  if (srgb !== undefined) {
    const parts = srgb.split(/[\s/]+/).filter(Boolean);
    if (parts.length < 3 || parts.length > 4) return undefined;
    const [red = "", green = "", blue = "", opacity] = parts;
    const unit = (part: string) => (part.endsWith("%") ? parseFloat(part) / 100 : parseFloat(part));
    return finish([unit(red) * 255, unit(green) * 255, unit(blue) * 255, alpha(opacity)]);
  }

  return undefined;
};

/** `top` painted over `bottom`. */
export const over = (top: Rgba, bottom: Rgba): Rgba => {
  const a = top[3];
  const b = bottom[3] * (1 - a);
  const total = a + b;
  if (total === 0) return TRANSPARENT;
  const mix = (index: 0 | 1 | 2) => (top[index] * a + bottom[index] * b) / total;
  return [mix(0), mix(1), mix(2), total];
};

/** The color seen through an `opacity`. */
export const fade = (color: Rgba, opacity: number): Rgba => [
  color[0],
  color[1],
  color[2],
  color[3] * clamp(opacity, 0, 1),
];

/** A color made opaque the way a page does: over white, the canvas's own color. */
export const opaque = (color: Rgba): Rgba => (color[3] >= 1 ? color : over(color, WHITE));

const linear = (value: number) => {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** Relative luminance (WCAG). */
export const luminance = (color: Rgba): number =>
  0.2126 * linear(color[0]) + 0.7152 * linear(color[1]) + 0.0722 * linear(color[2]);

/** WCAG contrast ratio, from 1 (the same) to 21 (black on white). */
export const contrast = (a: Rgba, b: Rgba): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};

/** Whether `color`, painted over `behind`, stands out enough to be seen. */
export const standsOut = (color: Rgba, behind: Rgba, min = MIN_CONTRAST): boolean => {
  if (color[3] <= 0) return false;
  const backdrop = opaque(behind);
  return contrast(over(color, backdrop), backdrop) >= min;
};

/** `share` of the way from one color to another, opaque. */
export const blend = (from: Rgba, to: Rgba, share: number): Rgba => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
  1,
];

/** The deep, cool dark that shades are mixed toward: kinder to a page than black. */
const SHADE: Rgba = [18, 26, 52, 1];

/** A color brought toward white, and toward a deep shade. */
export const lighter = (color: Rgba, share: number): Rgba => blend(color, WHITE, share);
export const darker = (color: Rgba, share: number): Rgba => blend(color, SHADE, share);

/** A color as canvas ink, at an opacity of its own. */
export const ink = (color: Rgba, opacity = 1): string =>
  `rgba(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])}, ${opacity})`;
