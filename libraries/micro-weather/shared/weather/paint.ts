/**
 * Small drawing helpers the phenomena share: soft sprites made once, and rounded outlines.
 */

/** A soft round sprite, `size` px across, from a radial gradient of color stops. */
export const sprite = (
  size: number,
  stops: readonly (readonly [number, string])[],
): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  if (pen === null) return canvas;
  const half = size / 2;
  const gradient = pen.createRadialGradient(half, half, 0, half, half, half);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, size, size);
  return canvas;
};

/** Adds a rounded rectangle to the current path (the corners clockwise from the top left). */
export const roundedPath = (
  pen: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  corners: readonly [number, number, number, number],
): void => {
  const fit = (radius: number) => Math.max(0, Math.min(radius, width / 2, height / 2));
  const [tl, tr, br, bl] = corners.map(fit) as [number, number, number, number];
  pen.moveTo(x + tl, y);
  pen.lineTo(x + width - tr, y);
  pen.arcTo(x + width, y, x + width, y + tr, tr);
  pen.lineTo(x + width, y + height - br);
  pen.arcTo(x + width, y + height, x + width - br, y + height, br);
  pen.lineTo(x + bl, y + height);
  pen.arcTo(x, y + height, x, y + height - bl, bl);
  pen.lineTo(x, y + tl);
  pen.arcTo(x, y, x + tl, y, tl);
  pen.closePath();
};
