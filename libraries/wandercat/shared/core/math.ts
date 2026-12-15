/**
 * Small pieces of arithmetic every part of the engine uses: clamping, easing, moving towards a
 * value, and boxes that overlap.
 */

/** An axis-aligned box in page pixels: its top-left corner and its size. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value;

/** Moves `value` towards `target` by at most `delta`. */
export const approach = (value: number, target: number, delta: number): number =>
  value < target ? Math.min(value + delta, target) : Math.max(value - delta, target);

/** Smoothstep: eases in and out over 0 to 1. */
export const ease = (t: number): number => t * t * (3 - 2 * t);

/** An angle brought into (-π, π]. */
export const wrapAngle = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Whether the point is inside the box, with `pad` pixels of slack. */
export const contains = (box: Box, x: number, y: number, pad = 0): boolean =>
  x >= box.x - pad &&
  x <= box.x + box.width + pad &&
  y >= box.y - pad &&
  y <= box.y + box.height + pad;

export const centerX = (box: Box): number => box.x + box.width / 2;
export const centerY = (box: Box): number => box.y + box.height / 2;

/** A speed brought down to at most `max`, keeping its direction. */
export const capSpeed = (vx: number, vy: number, max: number): { vx: number; vy: number } => {
  const speed = Math.hypot(vx, vy);
  if (speed <= max || speed === 0) return { vx, vy };
  return { vx: (vx * max) / speed, vy: (vy * max) / speed };
};
