/**
 * How a round part of a body meets the world: how deep a circle is into something solid and which
 * way out, and where the ground is under a point.
 *
 * The world only answers "is this point solid?", so a circle is checked on a lattice of points two
 * pixels apart (the page's own grain). Each solid point stands for a small square of ground; the
 * square the circle is deepest into decides the way out, which is how a circle rests on a flat
 * floor, leans on a corner and rolls into the bowl of a letter alike.
 */
import type { World } from "../world/world";

/** Pixels between the points a circle is checked on. */
const GRAIN = 2;
const HALF = GRAIN / 2;

export interface Overlap {
  /** How deep the circle is in, px. */
  depth: number;
  /** The way out, a unit vector. */
  nx: number;
  ny: number;
  /** Its center is inside something solid: it is on its way out, not bouncing off. */
  buried: boolean;
}

const found: Overlap = { depth: 0, nx: 0, ny: -1, buried: false };

/**
 * The deepest overlap of a circle with anything solid, or undefined when it touches nothing. The
 * object returned is reused by the next call.
 */
export const overlap = (
  world: World,
  x: number,
  y: number,
  radius: number,
): Overlap | undefined => {
  // Every point whose square of ground the circle could reach.
  const left = (Math.floor((x - radius) / GRAIN) + 0.5) * GRAIN;
  const top = (Math.floor((y - radius) / GRAIN) + 0.5) * GRAIN;
  const right = x + radius + HALF;
  const bottom = y + radius + HALF;
  const reach = radius * radius;
  let depth = 0;
  let nx = 0;
  let ny = 0;
  let buried = false;
  // Away from the solid points around the center: the way out when the center itself is inside.
  let awayX = 0;
  let awayY = 0;
  for (let sy = top; sy <= bottom; sy += GRAIN) {
    for (let sx = left; sx <= right; sx += GRAIN) {
      if (!world.solidAt(sx, sy)) continue;
      const cx = x < sx - HALF ? sx - HALF : x > sx + HALF ? sx + HALF : x;
      const cy = y < sy - HALF ? sy - HALF : y > sy + HALF ? sy + HALF : y;
      const dx = x - cx;
      const dy = y - cy;
      const distance = dx * dx + dy * dy;
      if (distance >= reach) continue;
      awayX += x - sx;
      awayY += y - sy;
      if (distance < 1e-6) {
        buried = true;
        continue;
      }
      const length = Math.sqrt(distance);
      if (radius - length > depth) {
        depth = radius - length;
        nx = dx / length;
        ny = dy / length;
      }
    }
  }
  if (buried) {
    const length = Math.hypot(awayX, awayY);
    found.buried = true;
    found.depth = GRAIN;
    // Evenly surrounded: up is the way out of a page.
    found.nx = length < 1e-3 ? 0 : awayX / length;
    found.ny = length < 1e-3 ? -1 : awayY / length;
    return found;
  }
  if (depth <= 0) return undefined;
  found.buried = false;
  found.depth = depth;
  found.nx = nx;
  found.ny = ny;
  return found;
};

/** Whether anything solid is within `radius` of the point (on the same lattice). */
export const anythingNear = (world: World, x: number, y: number, radius: number): boolean => {
  const left = (Math.floor((x - radius) / GRAIN) + 0.5) * GRAIN;
  const top = (Math.floor((y - radius) / GRAIN) + 0.5) * GRAIN;
  for (let sy = top; sy <= y + radius + HALF; sy += GRAIN) {
    for (let sx = left; sx <= x + radius + HALF; sx += GRAIN) {
      if (world.solidAt(sx, sy)) return true;
    }
  }
  return false;
};

/**
 * The top of the ground under a point: the first solid pixel from `from` down to `to`. Undefined
 * when there is none, or when `from` is already inside something (a wall, not a floor).
 */
export const groundBelow = (
  world: World,
  x: number,
  from: number,
  to: number,
): number | undefined => {
  if (world.solidAt(x, from)) return undefined;
  for (let y = Math.floor(from) + 1; y <= to; y++) {
    if (world.solidAt(x, y)) return y;
  }
  return undefined;
};
