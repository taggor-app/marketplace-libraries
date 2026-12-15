/**
 * Picked up by the pointer. The cat is held by the part of it that was grabbed (its scruff, its
 * middle, its rump) and the rest of it hangs limp from there and swings as the pointer moves: the
 * body's own physics does the swinging. Let go, it flies off with the pointer's speed, turns
 * itself round in the air and lands on its feet.
 */
import { capSpeed } from "../core/math";
import type { World } from "../world/world";
import { buried, rouse, unstick, type Part, type Physique, type Walker } from "./body";

/** The pointer's place and its recent trail: all a throw needs. */
export interface Trail {
  /** The pointer, page pixels. */
  px: number;
  py: number;
  /** Recent pointer positions, for the speed of a throw. */
  trail: { t: number; x: number; y: number }[];
}

export const newTrail = (px: number, py: number, t: number): Trail => ({
  px,
  py,
  trail: [{ t, x: px, y: py }],
});

export interface Hold extends Trail {
  /** The part held, and where the pointer took it from its center. */
  readonly part: Part;
  readonly ox: number;
  readonly oy: number;
}

const TRAIL_SECONDS = 0.12;
const MAX_THROW = 1600;
/** How quickly the held part catches up with the pointer, per second. */
const FOLLOW = 28;

/** Picks it up by the part nearest the pointer. */
export const pickUp = (walker: Walker, px: number, py: number, t: number): Hold => {
  let nearest = walker.rig.chest;
  let best = Infinity;
  for (const part of walker.rig.parts) {
    const distance = Math.hypot(part.x - px, part.y - py) - part.radius;
    if (distance < best) {
      best = distance;
      nearest = part;
    }
  }
  rouse(walker);
  walker.mode = "held";
  walker.leapt = undefined;
  walker.fall = 0;
  walker.anchor = undefined;
  walker.turn = undefined;
  walker.scramble = 0;
  walker.pin = { part: nearest, x: nearest.x, y: nearest.y };
  return {
    part: nearest,
    ox: px - nearest.x,
    oy: py - nearest.y,
    px,
    py,
    trail: [{ t, x: px, y: py }],
  };
};

export const movePointer = (hold: Trail, px: number, py: number, t: number): void => {
  hold.px = px;
  hold.py = py;
  hold.trail.push({ t, x: px, y: py });
  while (hold.trail.length > 2 && (hold.trail[0]?.t ?? t) < t - TRAIL_SECONDS) hold.trail.shift();
};

/** The pointer's velocity over the recent trail, px/s. */
export const pointerVelocity = (hold: Trail): { vx: number; vy: number } => {
  const first = hold.trail[0];
  const last = hold.trail[hold.trail.length - 1];
  if (first === undefined || last === undefined || last.t - first.t < 0.005)
    return { vx: 0, vy: 0 };
  const dt = last.t - first.t;
  return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
};

/** The pointer's velocity, capped to a sensible throw. */
export const throwVelocity = (trail: Trail): { vx: number; vy: number } => {
  const { vx, vy } = pointerVelocity(trail);
  return capSpeed(vx, vy, MAX_THROW);
};

/** One step in the hand: the held part follows the pointer smoothly; the body's step does the rest. */
export const stepHold = (hold: Hold, walker: Walker, dt: number): void => {
  const pin = walker.pin;
  if (pin === undefined) return;
  const share = Math.min(1, FOLLOW * dt);
  pin.x += (hold.px - hold.ox - pin.x) * share;
  pin.y += (hold.py - hold.oy - pin.y) * share;
};

/** Lets go: the body keeps the pointer's speed, and some of its own swing. */
export const letGo = (hold: Hold, walker: Walker, body: Physique, world: World): void => {
  const { vx, vy } = throwVelocity(hold);
  const held = hold.part;
  for (const part of walker.rig.parts) {
    if (part === held) continue;
    part.vx = vx + (part.vx - held.vx) * 0.35;
    part.vy = vy + (part.vy - held.vy) * 0.35;
  }
  held.vx = vx;
  held.vy = vy;
  walker.pin = undefined;
  walker.mode = "air";
  walker.airtime = 0;
  walker.leapt = undefined;
  walker.fall = 0;
  walker.noGrab = 0.3;
  walker.vx = vx;
  walker.vy = vy;
  rouse(walker);
  if (buried(world, walker)) unstick(world, body, walker);
};
