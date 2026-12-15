/** Helpers of the tests that run in a browser. */
import { taWorkshop } from "../shared/dom/workshop";

/** Lets the workshop read, pose and draw for a number of frames. */
export const settle = async (frames = 12): Promise<void> => {
  for (let frame = 0; frame < frames; frame++) {
    await new Promise((done) => requestAnimationFrame(done));
    taWorkshop().flush();
  }
};

/** Lets real time pass, with the workshop drawing every frame of it. */
export const during = async (milliseconds: number): Promise<void> => {
  const until = performance.now() + milliseconds;
  while (performance.now() < until) await settle(1);
};

/**
 * Lets the workshop draw until what `read` returns has held for a number of frames in a row, so a
 * test measures a settled drawing however long a busy machine takes to reach it.
 *
 * @returns Whether it settled within the time limit.
 */
export const steady = async (read: () => string, frames = 10, limit = 8000): Promise<boolean> => {
  const until = performance.now() + limit;
  let held = 0;
  let last = read();
  while (held < frames && performance.now() < until) {
    await settle(1);
    const now = read();
    held = now === last ? held + 1 : 0;
    last = now;
  }
  return held >= frames;
};

/** A plain block of a known size and look. */
export const block = (style: string, inner = ""): HTMLDivElement => {
  const div = document.createElement("div");
  div.style.cssText = `box-sizing: border-box; font: 16px sans-serif; ${style}`;
  div.innerHTML = inner;
  return div;
};

/** The canvas an object's body is drawn on. */
export const canvasOf = (root: ShadowRoot): HTMLCanvasElement => {
  const found = root.querySelector("canvas");
  if (found === null) throw new Error("no canvas");
  return found;
};

/** The color a canvas holds under a point of the screen. */
export const pixelAt = (
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
): { r: number; g: number; b: number; a: number } => {
  const pen = canvas.getContext("2d");
  if (pen === null) throw new Error("no 2D context");
  const rect = canvas.getBoundingClientRect();
  const [r = 0, g = 0, b = 0, a = 0] = pen.getImageData(
    Math.floor(((x - rect.left) / rect.width) * canvas.width),
    Math.floor(((y - rect.top) / rect.height) * canvas.height),
    1,
    1,
  ).data;
  return { r, g, b, a };
};

/** The box, in CSS px on screen, of the pixels a canvas painted (alpha over a threshold). */
export const paintedBox = (
  canvas: HTMLCanvasElement,
  threshold = 128,
): { left: number; top: number; right: number; bottom: number } => {
  const pen = canvas.getContext("2d");
  if (pen === null) throw new Error("no 2D context");
  const { data, width, height } = pen.getImageData(0, 0, canvas.width, canvas.height);
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > threshold) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
  }
  const rect = canvas.getBoundingClientRect();
  const scale = rect.width / width;
  return {
    left: rect.left + left * scale,
    top: rect.top + top * scale,
    right: rect.left + right * scale,
    bottom: rect.top + bottom * scale,
  };
};

/**
 * A picture of an element as the browser draws it, content and all, and a way to read the color
 * at a point of the screen.
 *
 * @param element - The element.
 */
export const pictureOf = async (
  element: Element,
): Promise<(x: number, y: number) => { r: number; g: number; b: number }> => {
  const { page } = await import("vitest/browser");
  const base64 = await page.screenshot({ element, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${base64}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const pen = canvas.getContext("2d");
  if (pen === null) throw new Error("no 2D context");
  pen.drawImage(image, 0, 0);
  const rect = element.getBoundingClientRect();
  const scale = image.naturalWidth / rect.width;
  return (x, y) => {
    const [r = 0, g = 0, b = 0] = pen.getImageData(
      Math.floor((x - rect.left) * scale),
      Math.floor((y - rect.top) * scale),
      1,
      1,
    ).data;
    return { r, g, b };
  };
};
