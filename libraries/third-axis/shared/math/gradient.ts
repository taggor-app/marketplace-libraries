/**
 * Reads a computed `background-image` into something a 2D canvas can paint: the content's own
 * gradients are painted small and wrapped around the body's sides. Pure functions, no DOM.
 */

/** One color stop: any CSS color, and where it sits along the gradient (0..1) once resolved. */
export interface TaStop {
  readonly color: string;
  readonly at: number;
}

/** A linear gradient: the line it runs along, in the box's own px. */
export interface TaLinear {
  readonly kind: "linear";
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
  readonly stops: readonly TaStop[];
}

/** A radial gradient, as a circle: its middle and radius, in the box's own px. */
export interface TaRadial {
  readonly kind: "radial";
  readonly center: { readonly x: number; readonly y: number };
  readonly radius: number;
  readonly stops: readonly TaStop[];
}

export type TaGradient = TaLinear | TaRadial;

/**
 * Splits text at the separators that are outside every pair of parentheses.
 *
 * @param text - The text.
 * @param separator - `,` or a space.
 */
export const taSplit = (text: string, separator: "," | " "): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (char === separator && depth === 0) {
      if (current.trim() !== "") parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim() !== "") parts.push(current.trim());
  return parts;
};

const LENGTH = /^-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?(%|px)$/;

/** A stop position as a share of the gradient's length, or `undefined` when it is not one. */
const position = (token: string, length: number): number | undefined => {
  const unit = LENGTH.exec(token)?.[1];
  if (unit === undefined) return undefined;
  const value = Number.parseFloat(token);
  return unit === "%" ? value / 100 : value / Math.max(1, length);
};

/** The stops of a gradient: positions left out are spread evenly between their neighbours. */
const stopsOf = (parts: readonly string[], length: number): TaStop[] => {
  const read: { color: string; at: number | undefined }[] = [];
  for (const part of parts) {
    const tokens = taSplit(part, " ");
    const places: number[] = [];
    while (tokens.length > 1) {
      const place = position(tokens.at(-1) ?? "", length);
      if (place === undefined) break;
      places.unshift(place);
      tokens.pop();
    }
    const color = tokens.join(" ");
    // A lone position is a color hint: it carries no color and is skipped.
    if (position(color, length) !== undefined) continue;
    if (places.length === 0) read.push({ color, at: undefined });
    for (const place of places) read.push({ color, at: place });
  }
  const first = read[0];
  const last = read.at(-1);
  if (first === undefined || last === undefined) return [];
  first.at ??= 0;
  last.at ??= 1;
  let floor = 0;
  for (let index = 0; index < read.length; index++) {
    const stop = read[index];
    if (stop === undefined) continue;
    if (stop.at === undefined) {
      let end = index;
      while (read[end]?.at === undefined) end++;
      const next = read[end]?.at ?? 1;
      const span = end - index + 1;
      for (let fill = index; fill < end; fill++) {
        const filled = read[fill];
        if (filled !== undefined) filled.at = floor + ((next - floor) * (fill - index + 1)) / span;
      }
    }
    // A stop never comes before the one in front of it.
    stop.at = Math.max(floor, stop.at ?? floor);
    floor = stop.at;
  }
  return read.map((stop) => ({ color: stop.color, at: Math.max(0, Math.min(1, stop.at ?? 0)) }));
};

const SIDES: Readonly<Record<string, number>> = { top: 0, right: 90, bottom: 180, left: 270 };

/** The angle of a linear gradient's first argument, CSS degrees, or `undefined` when it is a stop. */
const angleOf = (text: string, width: number, height: number): number | undefined => {
  const angle = /^(-?[\d.]+)(deg|grad|rad|turn)$/.exec(text);
  if (angle !== null) {
    const value = Number.parseFloat(angle[1] ?? "0");
    const unit = angle[2];
    if (unit === "deg") return value;
    if (unit === "grad") return value * 0.9;
    if (unit === "rad") return (value * 180) / Math.PI;
    return value * 360;
  }
  if (!text.startsWith("to ")) return undefined;
  const words = text.slice(3).trim().split(/\s+/);
  if (words.length === 1) return SIDES[words[0] ?? ""] ?? 180;
  // Toward a corner: the line is perpendicular to the box's other diagonal.
  const dx = words.includes("left") ? -height : height;
  const dy = words.includes("top") ? -width : width;
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
};

/** A length of a radial gradient's size or position, px. */
const along = (token: string | undefined, side: number, fallback: number): number => {
  if (token === undefined) return fallback;
  if (token === "center") return side / 2;
  if (token === "left" || token === "top") return 0;
  if (token === "right" || token === "bottom") return side;
  const value = Number.parseFloat(token);
  if (!Number.isFinite(value)) return fallback;
  return token.endsWith("%") ? (value / 100) * side : value;
};

/**
 * Reads one layer of a computed `background-image`.
 *
 * @param layer - One layer (`linear-gradient(…)`, `radial-gradient(…)`).
 * @param width - The box the gradient fills, px.
 * @param height - The box the gradient fills, px.
 * @returns The gradient, or `undefined` for anything else (an image, a conic gradient, `none`).
 */
export const taReadGradient = (
  layer: string,
  width: number,
  height: number,
): TaGradient | undefined => {
  const match = /^(?:repeating-)?(linear|radial)-gradient\((.*)\)$/s.exec(layer.trim());
  if (match === null) return undefined;
  const parts = taSplit(match[2] ?? "", ",");
  const head = parts[0];
  if (head === undefined) return undefined;
  if (match[1] === "linear") {
    const angle = angleOf(head, width, height);
    const radians = ((angle ?? 180) * Math.PI) / 180;
    const dx = Math.sin(radians);
    const dy = -Math.cos(radians);
    const length = Math.abs(width * dx) + Math.abs(height * dy);
    const stops = stopsOf(angle === undefined ? parts : parts.slice(1), length);
    if (stops.length === 0) return undefined;
    return {
      kind: "linear",
      from: { x: width / 2 - (dx * length) / 2, y: height / 2 - (dy * length) / 2 },
      to: { x: width / 2 + (dx * length) / 2, y: height / 2 + (dy * length) / 2 },
      stops,
    };
  }
  // Radial: `[shape] [size] [at x y]`, all optional; anything else is the first stop.
  const shaped = /^(?:circle|ellipse|closest|farthest|at\s|-?[\d.]+(?:px|%))/.test(head);
  const [before = "", after] = shaped ? head.split(/\s*\bat\s+/) : [""];
  const place = after === undefined ? [] : after.trim().split(/\s+/);
  const center = {
    x: along(place[0], width, width / 2),
    y: along(place[1], height, height / 2),
  };
  const sizes = before
    .split(/\s+/)
    .filter((token) => LENGTH.test(token))
    .map((token, index) => along(token, index === 0 ? width : height, 0));
  const corner = Math.hypot(
    Math.max(center.x, width - center.x),
    Math.max(center.y, height - center.y),
  );
  const side = Math.min(center.x, width - center.x, center.y, height - center.y);
  const radius =
    sizes.length > 0
      ? sizes.reduce((sum, size) => sum + size, 0) / sizes.length
      : before.includes("closest-side")
        ? Math.max(1, side)
        : corner;
  const stops = stopsOf(shaped ? parts.slice(1) : parts, radius);
  if (stops.length === 0) return undefined;
  return { kind: "radial", center, radius: Math.max(1, radius), stops };
};

/**
 * The layers of a computed `background-image`, the one painted first (the bottom one) first.
 *
 * @param image - The computed value.
 */
export const taLayers = (image: string): string[] =>
  image === "none" || image === "" ? [] : taSplit(image, ",").reverse();
