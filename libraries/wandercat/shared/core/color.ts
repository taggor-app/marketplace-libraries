/**
 * Colors as the page shows them, and the one question the world asks of them: does this stand
 * out from what is behind it? A box, a border or a letter is solid only when it does.
 *
 * Also lighter and darker tones of a color, worked out in OKLCH (where a step in lightness looks
 * like the same step whatever the hue): a coat's shading comes from its one color that way.
 */

/** Red, green and blue from 0 to 255, alpha from 0 to 1. */
export type Rgba = readonly [red: number, green: number, blue: number, alpha: number];

export const TRANSPARENT: Rgba = [0, 0, 0, 0];
export const WHITE: Rgba = [255, 255, 255, 1];

/** The WCAG contrast ratio from which text counts as visible. */
export const MIN_CONTRAST = 1.5;

/**
 * The WCAG contrast ratio from which a surface (a box's fill, a border) counts as visible. Far
 * lower than text's: a card a shade lighter than its page, about 1.06 to 1.1 in most designs, is
 * plainly a card to the visitor, and so it is to a cat.
 */
export const SURFACE_CONTRAST = 1.05;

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

/** A color as lightness (0 to 1), chroma (0 to about 0.4) and hue (radians), in OKLCH. */
export interface Tone {
  readonly light: number;
  readonly chroma: number;
  readonly hue: number;
}

const delinear = (value: number) =>
  255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

export const toneOf = (color: Rgba): Tone => {
  const red = linear(color[0]);
  const green = linear(color[1]);
  const blue = linear(color[2]);
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    light: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    chroma: Math.hypot(a, b),
    hue: Math.atan2(b, a),
  };
};

/** The channels of a tone, linear and unclamped: out of 0 to 1 when the screen cannot show it. */
const channelsOf = (tone: Tone): [number, number, number] => {
  const a = tone.chroma * Math.cos(tone.hue);
  const b = tone.chroma * Math.sin(tone.hue);
  const l = (tone.light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (tone.light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (tone.light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

/** The color of a tone. One too vivid for the screen keeps its lightness and hue and loses chroma. */
export const colorOf = (tone: Tone): Rgba => {
  const light = clamp(tone.light, 0, 1);
  let chroma = Math.max(0, tone.chroma);
  let channels = channelsOf({ light, chroma, hue: tone.hue });
  for (let tries = 0; tries < 24; tries++) {
    if (channels.every((value) => value >= -0.0005 && value <= 1.0005)) break;
    chroma *= 0.88;
    channels = channelsOf({ light, chroma, hue: tone.hue });
  }
  const [red, green, blue] = channels.map((value) => clamp(delinear(clamp(value, 0, 1)), 0, 255));
  return [red ?? 0, green ?? 0, blue ?? 0, 1];
};

/** A color as six hex digits (its alpha left out). */
export const hexOf = (color: Rgba): string =>
  `#${[color[0], color[1], color[2]]
    .map((value) => Math.round(value).toString(16).padStart(2, "0"))
    .join("")}`;
