/**
 * CSS colors read as numbers. The browser parses them (any syntax it knows: hex, rgb, hsl, oklch,
 * named colors) by painting one pixel on a small canvas, and the answer is kept.
 */

/** A color as red, green and blue (0..255) and alpha (0..1). */
export interface TaRgba {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

const known = new Map<string, TaRgba | undefined>();
let pen: CanvasRenderingContext2D | null | undefined;

/**
 * A CSS color as numbers.
 *
 * @param css - Any CSS color text.
 * @returns Its channels, or `undefined` when it is not a color the browser knows.
 */
export const taReadColor = (css: string): TaRgba | undefined => {
  if (known.has(css)) return known.get(css);
  // The common computed forms need no canvas.
  const plain = /^rgba?\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\s*\)$/.exec(css);
  let color: TaRgba | undefined;
  if (plain !== null) {
    color = {
      r: Number(plain[1]),
      g: Number(plain[2]),
      b: Number(plain[3]),
      a: plain[4] === undefined ? 1 : Number(plain[4]),
    };
  } else {
    if (pen === undefined) {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      pen = canvas.getContext("2d", { willReadFrequently: true });
    }
    if (pen !== null) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = "#010203";
      pen.fillStyle = css;
      const parsed = pen.fillStyle !== "#010203" || /^#0?10?20?3$/i.test(css.trim());
      if (parsed) {
        pen.fillRect(0, 0, 1, 1);
        const [r = 0, g = 0, b = 0, a = 0] = pen.getImageData(0, 0, 1, 1).data;
        color = a === 0 ? { r: 0, g: 0, b: 0, a: 0 } : { r, g, b, a: a / 255 };
      }
    }
  }
  if (known.size > 512) known.clear();
  known.set(css, color);
  return color;
};

/**
 * One color laid over another.
 *
 * @param over - The color on top.
 * @param under - The opaque color below.
 */
export const taOver = (over: TaRgba, under: TaRgba): TaRgba => ({
  r: over.r * over.a + under.r * (1 - over.a),
  g: over.g * over.a + under.g * (1 - over.a),
  b: over.b * over.a + under.b * (1 - over.a),
  a: 1,
});

/** `rgb(r g b)` of a color, alpha left out. */
export const taCss = (color: TaRgba): string =>
  `rgb(${String(Math.round(color.r))} ${String(Math.round(color.g))} ${String(Math.round(color.b))})`;
