/**
 * The geometry of the empty state illustrations, pure: the paths of the small shapes
 * the scenes share. No DOM, so the tests read strings.
 */
import { roundTo } from "../../../shared/numbers";

/** The scenes: nothing found, all done, no connection. */
export const VARIANTS = ["search", "inbox", "offline"] as const;

/** One of `VARIANTS`. */
export type Variant = (typeof VARIANTS)[number];

/** Rounds a coordinate to one decimal, so the paths stay short. */
const round = (value: number): number => roundTo(value, 1);

/**
 * A four-point sparkle: a star whose sides curve in toward its center.
 *
 * @param cx - Center x.
 * @param cy - Center y.
 * @param size - Distance from the center to a tip (a negative size is read as its absolute value).
 * @returns The path data, closed.
 */
export const sparkle = (cx: number, cy: number, size: number): string => {
  const tip = Math.abs(size);
  const waist = tip * 0.28;
  const points = [
    [cx, cy - tip],
    [cx + tip, cy],
    [cx, cy + tip],
    [cx - tip, cy],
  ] as const;
  const bends = [
    [cx + waist, cy - waist],
    [cx + waist, cy + waist],
    [cx - waist, cy + waist],
    [cx - waist, cy - waist],
  ] as const;
  const curves = points.map((_, at) => {
    const bend = bends[at] ?? [cx, cy];
    const next = points[(at + 1) % points.length] ?? [cx, cy];
    return `Q${String(round(bend[0]))} ${String(round(bend[1]))} ${String(round(next[0]))} ${String(round(next[1]))}`;
  });
  return `M${String(round(cx))} ${String(round(cy - tip))}${curves.join("")}Z`;
};

/**
 * One arc of a wireless signal glyph: a quarter circle opening upward, centered above its origin.
 *
 * @param cx - The x of the glyph's dot.
 * @param cy - The y of the glyph's dot.
 * @param radius - The radius of the arc.
 * @returns The path data, from the left end to the right end.
 */
export const signalArc = (cx: number, cy: number, radius: number): string => {
  const reach = Math.abs(radius) * Math.SQRT1_2;
  return `M${String(round(cx - reach))} ${String(round(cy - reach))}A${String(round(Math.abs(radius)))} ${String(round(Math.abs(radius)))} 0 0 1 ${String(round(cx + reach))} ${String(round(cy - reach))}`;
};
