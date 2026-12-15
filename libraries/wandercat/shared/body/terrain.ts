/**
 * Reading the ground around a body: whether it is high up on the screen, whether there is ground
 * ahead within a fall it would take, which way the nearest edge down is, where it could leap to,
 * and where there is a wall to climb or a ledge to kick off a wall for.
 */
import type { Rect } from "../core/shapes";
import { touches, type World } from "../world/world";
import { fits, type Direction, type Physique, type Walker } from "./body";
import { groundBelow } from "./contact";

/** Whether it stands near the top of the screen, where it would rather make its way down. */
export const highUp = (walker: Walker, body: Physique, view: Rect): boolean =>
  walker.y + body.height < view.y + view.height * 0.22;

/** Whether there is ground ahead within a fall of `drop` pixels. */
export const groundAhead = (
  world: World,
  body: Physique,
  walker: Walker,
  dir: Direction,
  drop = 80,
): boolean => {
  const x = dir > 0 ? walker.x + body.width + 4 : walker.x - 4;
  for (let depth = 1; depth <= drop; depth++) {
    if (world.solidAt(x, walker.y + body.height + depth)) return true;
  }
  return false;
};

/**
 * The side with the nearest way down, looking up to `reach` pixels each way: the nearest place it
 * could walk to (no higher than a step up) and sink lower than a step down there. A crack it would
 * not fit through (between two letters, say) is no way down.
 */
export const nearestEdge = (
  world: World,
  body: Physique,
  walker: Walker,
  reach = 320,
): Direction => {
  const below = walker.y + body.stepUp + 2;
  const above = walker.y - body.stepUp;
  const wayDown = (x: number) => fits(world, body, x, above) && fits(world, body, x, below);
  for (let d = 4; d <= reach; d += 4) {
    if (wayDown(walker.x + d)) return 1;
    if (wayDown(walker.x - d)) return -1;
  }
  return 0;
};

/** A place to leap to: where the cat's middle lands, and the surface it lands on. */
export interface Perch {
  readonly x: number;
  readonly y: number;
}

/**
 * The nearest place ahead a body could leap up onto: a surface between `low` and `rise` pixels
 * above its feet, within `reach` pixels of its front, with room for the body to stand there and
 * nothing over the body's head up to that height (it does not leap from under a shelf).
 */
export const perchAhead = (
  world: World,
  body: Physique,
  walker: Walker,
  dir: Direction,
  rise: number,
  reach: number,
  low = 16,
): Perch | undefined => {
  if (dir === 0) return undefined;
  const feet = walker.y + body.height;
  // Clear air from its head up to standing height at `y`: nothing to bump into on the way up.
  const free = (y: number) => {
    const top = y - body.height;
    return !touches(world, walker.x, top, body.width, walker.y - top);
  };
  for (let d = 8; d <= reach; d += 4) {
    const x = dir > 0 ? walker.x + body.width + d : walker.x - d;
    for (let y = Math.round(feet - rise); y <= feet - low; y++) {
      if (!world.solidAt(x, y) || world.solidAt(x, y - 1)) continue;
      // Standing there with its front paws just past the edge it lands on.
      const left = dir > 0 ? x - 4 : x - body.width + 4;
      // Room to stand there, and room above it to leap that high (not from under a shelf).
      if (fits(world, body, left, y - body.height) && free(y)) {
        return { x: left + body.width / 2, y };
      }
    }
  }
  return undefined;
};

/**
 * How high what stands in its way is, over its feet: the first height at which there is open air
 * just past its front. Undefined when it is taller than `most`.
 */
export const riseAhead = (
  world: World,
  body: Physique,
  walker: Walker,
  dir: Direction,
  most: number,
): number | undefined => {
  const x = dir > 0 ? walker.x + body.width + 3 : walker.x - 3;
  const feet = walker.y + body.height;
  for (let rise = 2; rise <= most; rise += 2) {
    if (!world.solidAt(x, feet - rise)) return rise;
  }
  return undefined;
};

/**
 * Whether what stands right in front of it is a wall: solid all the way from its feet to `tall`
 * pixels over them (the side of a big box, the edge of the window).
 */
export const wallAhead = (
  world: World,
  body: Physique,
  walker: Walker,
  dir: Direction,
  tall: number,
): boolean => {
  if (dir === 0) return false;
  const x = dir > 0 ? walker.x + body.width + 3 : walker.x - 3;
  const feet = walker.y + body.height;
  for (let rise = 4; rise <= tall; rise += 4) {
    if (!world.solidAt(x, feet - rise)) return false;
  }
  return true;
};

/**
 * Whether there is a wall that tall within `reach` pixels that way that it could get to and
 * climb: level ground all the way to its foot, or ground that ends no more than `leap` pixels
 * short of it (a wall across a gap it can jump: the edge of the window beside a column of text).
 */
export const wallWithin = (
  world: World,
  body: Physique,
  walker: Walker,
  dir: Direction,
  reach: number,
  tall: number,
  leap = 0,
): boolean => {
  if (dir === 0) return false;
  const front = dir > 0 ? walker.x + body.width : walker.x;
  const feet = walker.y + body.height;
  const level = feet - body.height / 2;
  const wallAt = (x: number) => {
    for (let rise = 4; rise <= tall; rise += 4) {
      if (!world.solidAt(x, feet - rise)) return false;
    }
    return true;
  };
  for (let d = 3; d <= reach; d += 4) {
    const x = front + dir * d;
    if (world.solidAt(x, level)) return wallAt(x);
    if (groundBelow(world, x, feet - body.stepUp, feet + body.stepUp) !== undefined) continue;
    // The ground ends here: only a wall just across the gap will do.
    for (let gap = 4; gap <= leap; gap += 4) {
      if (world.solidAt(x + dir * gap, level)) return wallAt(x + dir * gap);
    }
    return false;
  }
  return false;
};

/**
 * A ledge to kick off a wall for: the nearest place a body could stand, `away` from a wall at
 * `x`, no further than `reach` pixels, between `rise` pixels over `y` and `drop` under it.
 */
export const ledgeAcross = (
  world: World,
  body: Physique,
  x: number,
  y: number,
  away: Direction,
  reach: number,
  rise: number,
  drop: number,
): Perch | undefined => {
  if (away === 0) return undefined;
  for (let d = body.width; d <= reach; d += 4) {
    const edge = x + away * d;
    for (let top = Math.round(y - rise); top <= y + drop; top++) {
      if (!world.solidAt(edge, top) || world.solidAt(edge, top - 1)) continue;
      // Standing there with its hind paws just past the edge nearest the wall.
      const left = away > 0 ? edge - 4 : edge - body.width + 4;
      if (fits(world, body, left, top - body.height)) return { x: left + body.width / 2, y: top };
    }
  }
  return undefined;
};
