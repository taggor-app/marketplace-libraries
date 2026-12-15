/**
 * The swatch: a small painting of the content's own colors (its background, its gradients, its
 * pictures and the boxes inside it), made on a 2D canvas. The renderer wraps it around the body's
 * sides, so they continue what the face shows instead of taking one flat color.
 */
import { taLayers, taReadGradient } from "../math/gradient";
import { taCss, taReadColor, type TaRgba } from "./colors";
import type { TaPaint, TaSurvey } from "./survey";

/** What was painted. */
export interface TaSwatch {
  readonly canvas: HTMLCanvasElement;
  /** Whether the content covers the whole face with opaque paint. */
  readonly solid: boolean;
  /** The color along the content's edge: what its sides and its glow are made of. */
  readonly tone: TaRgba;
}

/** The longest side of a swatch, px. */
const SWATCH_SIDE = 96;

/** Whether a picture may be read back once painted: one from another site may not. */
const readable = new WeakMap<Element, boolean>();
const mayRead = (picture: HTMLImageElement | HTMLCanvasElement): boolean => {
  const known = readable.get(picture);
  if (known !== undefined) return known;
  let answer = false;
  try {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const pen = probe.getContext("2d");
    if (pen !== null) {
      pen.drawImage(picture, 0, 0, 1, 1);
      pen.getImageData(0, 0, 1, 1);
      answer = true;
    }
  } catch {
    answer = false;
  }
  readable.set(picture, answer);
  return answer;
};

/** Paints one box: its color, its gradients and its picture. */
const paintBox = (
  pen: CanvasRenderingContext2D,
  paint: TaPaint,
  originX: number,
  originY: number,
  scale: number,
  rounded: boolean,
): void => {
  const x = (paint.x - originX) * scale;
  const y = (paint.y - originY) * scale;
  const width = paint.width * scale;
  const height = paint.height * scale;
  pen.save();
  pen.beginPath();
  if (rounded && typeof pen.roundRect === "function") {
    pen.roundRect(
      x,
      y,
      width,
      height,
      paint.radii.map((radius) => radius * scale),
    );
  } else {
    pen.rect(x, y, width, height);
  }
  pen.clip();
  const color = taReadColor(paint.color);
  if (color !== undefined && color.a > 0) {
    pen.globalAlpha = color.a;
    pen.fillStyle = taCss(color);
    pen.fillRect(x, y, width, height);
    pen.globalAlpha = 1;
  }
  for (const layer of taLayers(paint.image)) {
    const gradient = taReadGradient(layer, paint.width, paint.height);
    if (gradient === undefined) continue;
    const fill =
      gradient.kind === "linear"
        ? pen.createLinearGradient(
            x + gradient.from.x * scale,
            y + gradient.from.y * scale,
            x + gradient.to.x * scale,
            y + gradient.to.y * scale,
          )
        : pen.createRadialGradient(
            x + gradient.center.x * scale,
            y + gradient.center.y * scale,
            0,
            x + gradient.center.x * scale,
            y + gradient.center.y * scale,
            gradient.radius * scale,
          );
    try {
      for (const stop of gradient.stops) fill.addColorStop(stop.at, stop.color);
    } catch {
      // A color the canvas does not know: this layer is left out.
      continue;
    }
    pen.fillStyle = fill;
    pen.fillRect(x, y, width, height);
  }
  const { picture } = paint;
  if (picture !== undefined && mayRead(picture)) {
    const natural =
      picture instanceof HTMLImageElement
        ? { width: picture.naturalWidth, height: picture.naturalHeight }
        : { width: picture.width, height: picture.height };
    if (paint.cover && natural.width > 0 && natural.height > 0) {
      // Cropped to fill: the whole picture is drawn larger than the box, which clips it.
      const zoom = Math.max(width / natural.width, height / natural.height);
      pen.drawImage(
        picture,
        x + (width - natural.width * zoom) / 2,
        y + (height - natural.height * zoom) / 2,
        natural.width * zoom,
        natural.height * zoom,
      );
    } else {
      pen.drawImage(picture, x, y, width, height);
    }
  }
  pen.restore();
};

/**
 * Paints the swatch of a content.
 *
 * @param survey - What was read of the content.
 * @param canvas - The swatch's canvas, kept between paintings.
 * @returns The swatch, or `undefined` where there is no 2D canvas.
 */
export const taPaintSwatch = (
  survey: TaSurvey,
  canvas: HTMLCanvasElement,
): TaSwatch | undefined => {
  const { shape, backdrop } = survey;
  const scale = Math.min(1, SWATCH_SIDE / Math.max(1, shape.width, shape.height));
  const width = Math.max(4, Math.round(shape.width * scale));
  const height = Math.max(4, Math.round(shape.height * scale));
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (pen === null) return undefined;
  const sx = width / Math.max(1, shape.width);
  pen.clearRect(0, 0, width, height);
  paintBox(pen, survey.ground, shape.x, shape.y, sx, false);

  // Solid when the shape's own paint covers the face: read where its corners cannot cut.
  let solid = true;
  for (const [u, v] of [
    [0.5, 0.5],
    [0.5, 0.08],
    [0.5, 0.92],
    [0.08, 0.5],
    [0.92, 0.5],
  ] as const) {
    const pixel = pen.getImageData(
      Math.min(width - 1, Math.floor(u * width)),
      Math.min(height - 1, Math.floor(v * height)),
      1,
      1,
    ).data;
    if ((pixel[3] ?? 0) < 247) solid = false;
  }

  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = taCss(backdrop);
  pen.fillRect(0, 0, width, height);
  pen.globalCompositeOperation = "source-over";
  for (const paint of survey.paints) paintBox(pen, paint, shape.x, shape.y, sx, true);

  // The tone: the mean color of the swatch's outer ring.
  const data = pen.getImageData(0, 0, width, height).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let y = 0; y < height; y++) {
    const edgeRow = y === 0 || y === height - 1;
    for (let x = 0; x < width; x += edgeRow ? 1 : width - 1) {
      const at = (y * width + x) * 4;
      r += data[at] ?? 0;
      g += data[at + 1] ?? 0;
      b += data[at + 2] ?? 0;
      count++;
    }
  }
  const tone = count === 0 ? backdrop : { r: r / count, g: g / count, b: b / count, a: 1 };
  return { canvas, solid, tone };
};
