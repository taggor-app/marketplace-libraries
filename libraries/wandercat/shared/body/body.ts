/**
 * A cat's body: a soft, jointed thing, not a box. Three round parts make its trunk (hips, middle,
 * chest), a fourth its head, and a chain of small ones its tail. They are held together the way a
 * spine holds a cat: firmly along its length, loosely across it, and as firmly as its muscles are
 * tense at the moment (its `tone`).
 *
 * It stands on its legs, not on its trunk: under the hips and under the chest it feels for the
 * ground and pushes itself up to the height its stance asks for, like a spring. So each end stands
 * where its own ground is: on a slope the cat tilts, on a step its front climbs first, and over a
 * gap too wide to step across (the bowl of a big letter) that end has nothing to stand on and
 * sinks in, while the other end holds on. Lying down, its legs fold and its trunk rests on
 * whatever is under it, part by part: it drapes.
 *
 * In the air it turns itself round and lands on its feet: fallen rather than jumped, its front
 * comes round first and its hind end follows, its tail swinging the other way, and it lands with a
 * dip it recovers from. It hooks its front paws on ledges and pulls itself up, its hind end
 * swinging. It clings to a wall (the side of a box, the edge of the window), climbs it in short
 * bursts, slides down it, or kicks off it. Picked up, it hangs limp from the pointer by the part
 * that was grabbed.
 *
 * Every step works in small moves against the world (a fast body takes several a step), so a fall
 * never passes through a thin floor.
 */
import { approach, clamp, wrapAngle } from "../core/math";
import { freePlace, touches, type World } from "../world/world";
import { anythingNear, groundBelow, overlap } from "./contact";
import { newFeet, stepFeet, type Foot } from "./gait";

/** What a body can do, and its size. */
export interface Physique {
  /** The box it takes up standing, for finding room: long and low. */
  readonly width: number;
  readonly height: number;
  /** The scale it is drawn at. */
  readonly scale: number;
  /** Its trunk: the radius of each part and the distance between neighbours. */
  readonly radius: number;
  readonly segment: number;
  /** Its head's radius, and how far it is from the chest. */
  readonly headRadius: number;
  readonly neck: number;
  /** How long its legs are: the height of its hips over the ground, standing. */
  readonly leg: number;
  /** Walking speed, px/s. */
  readonly walk: number;
  /** How fast it reaches its walking speed on the ground and in the air, px/s². */
  readonly accel: number;
  readonly airAccel: number;
  /** Take-off speed of a jump, px/s. */
  readonly jump: number;
  readonly gravity: number;
  readonly maxFall: number;
  /** The tallest step it walks up without jumping, px. */
  readonly stepUp: number;
  readonly ledgeGrab: boolean;
}

/** What its legs are doing. */
export type Legs = "stand" | "sit" | "tuck" | "stretch" | "crouch" | "knead";

/**
 * How it carries itself: the stance its muscles work towards. Lengths are in body units (pixels at
 * size 1). The pose sets a carriage for what the cat is doing, and the body eases into it.
 */
export interface Carriage {
  /** The height of the hips and of the chest over the ground under each. */
  hip: number;
  chest: number;
  /** How long its spine is, from 1 (stretched out walking) down (bunched up sitting). */
  span: number;
  /** How tense it is, from 0 (limp: asleep, picked up) to 1. */
  tone: number;
  /** Where its head is from its chest: forwards, and down (up is negative). */
  headX: number;
  headY: number;
  /** The tail: lifted from 0 (trailing) to 1 (straight up), curled, and how far and fast it sways. */
  tailLift: number;
  tailCurl: number;
  tailSway: number;
  tailBeat: number;
  /** How far its back arches: its middle off the line from hips to chest, towards its back. */
  arch: number;
  /** It holds on where it lies (claws, weight): it does not slide. */
  grip: boolean;
  legs: Legs;
}

export type Mode = "ground" | "air" | "hang" | "cling" | "held";

export type Direction = -1 | 0 | 1;

/** A round part of the body. */
export interface Part {
  x: number;
  y: number;
  /** Where it was a step ago. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  readonly radius: number;
  /** It touched something solid in the last step, and which way that pushed it. */
  touching: boolean;
  nx: number;
  ny: number;
  /** Nothing solid is near: it is not checked again this step. */
  clear: boolean;
  /** Its center was inside something solid. */
  buried: boolean;
  /** Where it was when the body last stirred: it rests once nothing has left its place a while. */
  restX: number;
  restY: number;
}

export interface Rig {
  readonly hip: Part;
  readonly middle: Part;
  readonly chest: Part;
  readonly head: Part;
  /** From the rump to the tip. */
  readonly tail: readonly Part[];
  /** The trunk and the head: what meets the world. */
  readonly parts: readonly Part[];
}

/** What its front paws hold: the edge of a ledge, or a place on a wall. */
export interface Anchor {
  x: number;
  y: number;
  /** How far its chest hangs from it. */
  rope: number;
  /** Seconds it has held on (on a wall: without climbing or sliding). */
  age: number;
  /** It is pulling itself up onto the ledge. */
  climbing: boolean;
  /** The side the wall it clings to is on; 0 for a ledge. */
  readonly wall: Direction;
  /** On a wall: climbing (1), sliding down (-1) or holding still, and seconds into the climb. */
  pull: Direction;
  beat: number;
}

export interface Walker {
  /** The top-left corner of the box it would stand in, page pixels: for finding room. */
  x: number;
  y: number;
  /** The speed of its trunk. */
  vx: number;
  vy: number;
  face: 1 | -1;
  mode: Mode;
  readonly rig: Rig;
  readonly feet: Foot[];
  /** The stance it is in now, easing towards what its pose asks. */
  readonly carriage: Carriage;
  /** The ground its hips and chest stand on (the top of it), when they stand. */
  hipGround: number | undefined;
  chestGround: number | undefined;
  /** Which side its legs are on, from -1 to 1: it passes through 0 as it twists round. */
  roll: number;
  /** A turn on the spot, from 0 to 1; undefined when it is not turning. */
  turn: number | undefined;
  /** A moment after walking off an edge in which a jump still counts as from the ground. */
  coyote: number;
  /** Time left before it may hook a ledge again (after letting go of one). */
  noGrab: number;
  /** The side it bumped into in the last step, if any. */
  blocked: Direction;
  anchor: Anchor | undefined;
  /** Seconds left of the scramble that follows a climb: its hind end kicks its way up. */
  scramble: number;
  /** The part the pointer holds, and where the pointer is. */
  pin: { readonly part: Part; x: number; y: number } | undefined;
  /** Seconds since it left the ground. */
  airtime: number;
  /** In the air by a jump of its own: the height of its hips when it took off. */
  leapt: number | undefined;
  /** Seconds it has been falling without having jumped (dropped, off a ledge, off a wall). */
  fall: number;
  /** How fast it is turning itself round in the air, rad/s: its tail swings against it. */
  spin: number;
  /** How fast it came down when it last landed, px/s; the scene takes it (for the dust). */
  landed: number;
  /** The dip of a landing, from 1 (the hardest) down to 0 as it recovers. */
  squash: number;
  /** Distance walked, for the step cycle. */
  stride: number;
  /** Seconds it has been still; still long enough, it rests and is not simulated. */
  still: number;
  resting: boolean;
  /** Seconds of its own time, for its tail. */
  clock: number;
}

export interface Input {
  readonly dir: Direction;
  /** Pressed in this step: jumps once. */
  readonly jump: boolean;
  /** Pull up: onto the ledge it hangs from, or the end of it that hangs in a gap. */
  readonly up: boolean;
  /** Let go of a ledge. */
  readonly down: boolean;
  /** Back away, without turning round. */
  readonly back?: boolean;
  /** How hard it jumps, from 0 to 1 (all it has, when left out). */
  readonly spring?: number;
  /** Its paws ready in the air: it takes hold of a wall it jumps at, or an edge it falls past. */
  readonly grab?: boolean;
}

export const STILL: Input = { dir: 0, jump: false, up: false, down: false };

/** Rounds of pulling the body into shape each step. */
const ROUNDS = 4;
/** How stiffly its legs hold it up (rad/s), and how quickly the bounce dies (1 is no bounce). */
const SPRING = 38;
const DAMPING = 0.7;
/** How far under its feet the ground may be and still hold them, body units. */
const SNAP = 3;
/** How far ahead of and behind a part its paws find ground, in radii. */
const PAW_SPREAD = 0.9;
/** How much further its paws reach across a gap as it walks, in radii. */
const PAW_REACH = [2.2, 3.4] as const;
/** How far down an end hangs over an edge the cat leans over, in leg lengths. */
const LEAN = 0.7;
/** How fast it turns itself upright in the air, rad/s. */
const RIGHTING = 11;
/** The same when it fell rather than jumped: slow enough for the twist to show. */
const RIGHTING_FALLEN = 8;
/** Seconds a turn on the spot takes, and how short its trunk is drawn in the middle of one. */
const TURN_SECONDS = 0.3;
const TURN_SQUEEZE = 0.25;
/** The longest it hangs from a ledge before giving up, and how fast it pulls up (px/s at size 1). */
const HANG_SECONDS = 1.8;
const CLIMB_SPEED = 230;
const SCRAMBLE_SECONDS = 0.7;
/** The longest it clings to a wall without moving before its grip gives. */
const CLING_SECONDS = 7;
/** Up a wall it goes in bursts: seconds from one to the next, seconds of each, px/s at size 1. */
const BURST_EVERY = 0.56;
const BURST_SECONDS = 0.24;
const WALL_CLIMB = 165;
/** How fast it slides down a wall, px/s at size 1. */
const WALL_SLIDE = 140;
/** Jumping at a wall, it takes hold once it rises no faster than this share of its jump. */
const TAKES_HOLD = 0.35;
/** How far into a wall its hold is felt for, px (a cell of the page's grid). */
const WALL_DEPTH = 2;
/** How fast its front comes forward and down when it stands reared up on its hind legs, px/s at size 1. */
const COME_DOWN = 90;
/** How much of its jump goes sideways when it kicks off a wall. */
const KICK = 0.34;
/** Falling this far off upright (rad), its front leads the turn by this share. */
const TWIST_FROM = 0.5;
const TWIST = 0.4;
/** Seconds the hardest landing takes to recover from. */
const SQUASH_SECONDS = 0.45;
/** Seconds of falling after which a fall is a long one: it spreads out and braces. */
export const LONG_FALL = 0.4;
/** Seconds of stillness before it rests, and how far a part may stray and still count as still, px. */
const REST_AFTER = 0.7;
const REST_SLACK = 0.6;
/** No part ever moves faster than this, px/s. */
const TOP_SPEED = 1800;
/** How quickly a part swinging against the rest of the body comes to rest with it, per second. */
const JOINTS = 5;
/** How quickly a body swinging from the pointer slows, per second. */
const HELD_DRAG = 3;
/** How quickly sliding along something slows a part, per second. */
const SLIDE = 9;

const part = (x: number, y: number, radius: number): Part => ({
  x,
  y,
  px: x,
  py: y,
  vx: 0,
  vy: 0,
  radius,
  touching: false,
  nx: 0,
  ny: -1,
  clear: false,
  buried: false,
  restX: x,
  restY: y,
});

/** Standing, at ease. */
export const STANDING: Carriage = {
  hip: 9.8,
  chest: 9.8,
  span: 1,
  tone: 1,
  headX: 4.6,
  headY: -6.4,
  tailLift: 0.8,
  tailCurl: 0.3,
  tailSway: 0.3,
  tailBeat: 1.7,
  arch: 0,
  grip: false,
  legs: "stand",
};

/** A body standing with its box's top-left corner at (x, y), facing right. */
export const newWalker = (x: number, y: number, body: Physique): Walker => {
  const s = body.scale;
  const ground = y + body.height;
  const hip = part(x + body.radius, ground - STANDING.hip * s, body.radius);
  const chest = part(hip.x + body.segment * 2, hip.y, body.radius);
  const middle = part((hip.x + chest.x) / 2, hip.y, body.radius);
  const head = part(chest.x + STANDING.headX * s, chest.y + STANDING.headY * s, body.headRadius);
  const tail: Part[] = [];
  for (let i = 0; i < TAIL_PARTS; i++) {
    tail.push(part(hip.x - body.radius - (i + 1) * TAIL_SEGMENT * s, hip.y, 1.5 * s));
  }
  const rig: Rig = { hip, middle, chest, head, tail, parts: [hip, middle, chest, head] };
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    face: 1,
    mode: "air",
    rig,
    feet: newFeet(rig, body),
    carriage: { ...STANDING },
    hipGround: undefined,
    chestGround: undefined,
    roll: 1,
    turn: undefined,
    coyote: 0,
    noGrab: 0,
    blocked: 0,
    anchor: undefined,
    scramble: 0,
    pin: undefined,
    airtime: 0,
    leapt: undefined,
    fall: 0,
    spin: 0,
    landed: 0,
    squash: 0,
    stride: 0,
    still: 0,
    resting: false,
    clock: 0,
  };
};

/** How much of its speed a part of the tail keeps from one step to the next. */
const TAIL_GLIDE = 0.82;
/** How much of the way to its shape a part of the tail goes each step, on the ground. */
const TAIL_FOLLOW = 0.16;
/** The tail: how many parts, and how far apart, body units. */
const TAIL_PARTS = 5;
const TAIL_SEGMENT = 3.3;

/** A body's size: all `fits` needs. */
export type Extent = Pick<Physique, "width" | "height">;

export const fits = (world: World, body: Extent, x: number, y: number): boolean =>
  !touches(world, x, y, body.width, body.height);

/** Whether it stands on something. */
export const standing = (walker: Walker): boolean => walker.mode === "ground";

/** Every part of it, tail included. */
const everyPart = (rig: Rig, each: (part: Part) => void): void => {
  for (const one of rig.parts) each(one);
  for (const one of rig.tail) each(one);
};

/** Moves the whole body by (dx, dy), keeping its speed. */
export const shift = (walker: Walker, dx: number, dy: number): void => {
  everyPart(walker.rig, (one) => {
    one.x += dx;
    one.y += dy;
    one.px += dx;
    one.py += dy;
  });
  for (const foot of walker.feet) {
    foot.x += dx;
    foot.y += dy;
    foot.fromX += dx;
    foot.fromY += dy;
    foot.toX += dx;
    foot.toY += dy;
    foot.jointX += dx;
    foot.jointY += dy;
  }
  walker.x += dx;
  walker.y += dy;
  if (walker.hipGround !== undefined) walker.hipGround += dy;
  if (walker.chestGround !== undefined) walker.chestGround += dy;
  walker.resting = false;
  walker.still = 0;
};

/** Puts its box's top-left corner at (x, y), standing still in the air there. */
export const moveTo = (walker: Walker, x: number, y: number): void => {
  shift(walker, x - walker.x, y - walker.y);
  everyPart(walker.rig, (one) => {
    one.vx = 0;
    one.vy = 0;
  });
  walker.vx = 0;
  walker.vy = 0;
  walker.mode = "air";
  walker.anchor = undefined;
  walker.scramble = 0;
  walker.leapt = undefined;
  walker.fall = 0;
  walker.hipGround = undefined;
  walker.chestGround = undefined;
};

/** Gives the whole body one speed. */
export const fling = (walker: Walker, vx: number, vy: number): void => {
  everyPart(walker.rig, (one) => {
    one.vx = vx;
    one.vy = vy;
  });
  walker.vx = vx;
  walker.vy = vy;
  walker.resting = false;
  walker.still = 0;
};

/** Takes off with that speed, as by a jump of its own. */
export const takeOff = (walker: Walker, vx: number, vy: number): void => {
  fling(walker, vx, vy);
  walker.anchor = undefined;
  walker.turn = undefined;
  walker.mode = "air";
  walker.leapt = walker.rig.hip.y;
  walker.fall = 0;
};

/** Wakes a resting body: something about it or under it changed. */
export const rouse = (walker: Walker): void => {
  walker.resting = false;
  walker.still = 0;
};

/** Whether its trunk is inside something solid, all of it: the page changed around it. */
export const buried = (world: World, walker: Walker): boolean => {
  const { hip, middle, chest } = walker.rig;
  return (
    world.solidAt(hip.x, hip.y) &&
    world.solidAt(middle.x, middle.y) &&
    world.solidAt(chest.x, chest.y)
  );
};

/**
 * Moves a buried body to the nearest free place: up first, so a body inside a box ends on top of
 * it, then sideways. False when no free place is near.
 */
export const unstick = (world: World, body: Physique, walker: Walker, reach = 400): boolean => {
  const place = freePlace(world, body.width, body.height, walker.x, walker.y, reach);
  if (place === undefined) return false;
  if (place.x !== walker.x || place.y !== walker.y)
    shift(walker, place.x - walker.x, place.y - walker.y);
  return true;
};

/** The way its spine points, from hips to chest (a unit vector), and its length. */
const spine = { x: 1, y: 0, length: 1 };
const readSpine = (walker: Walker): void => {
  const { hip, chest } = walker.rig;
  const dx = chest.x - hip.x;
  const dy = chest.y - hip.y;
  const length = Math.hypot(dx, dy);
  spine.length = length;
  if (length < 1e-3) {
    spine.x = walker.face;
    spine.y = 0;
    return;
  }
  spine.x = dx / length;
  spine.y = dy / length;
};

/** The way its spine points (a unit vector from hips to chest). */
export const spineOf = (walker: Walker): { readonly x: number; readonly y: number } => {
  readSpine(walker);
  return { x: spine.x, y: spine.y };
};

/**
 * Keeps two parts `rest` apart, making up `share` of what is missing: `lead` of it by moving the
 * first part, the rest by moving the second (a part that pulls the other along moves less).
 */
const tie = (a: Part, b: Part, rest: number, share: number, onlyPush = false, lead = 0.5): void => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-4 || (onlyPush && length >= rest)) return;
  const off = ((length - rest) / length) * share;
  a.x += dx * off * lead;
  a.y += dy * off * lead;
  b.x -= dx * off * (1 - lead);
  b.y -= dy * off * (1 - lead);
};

/**
 * The ground a part's paws find: the highest floor under it, a paw's spread ahead of it or behind
 * it (so it steps over the cracks between letters), no higher than a step up. Walking, with
 * nothing there, its paws reach further ahead: it steps across a gap it can span.
 */
const feel = (
  world: World,
  one: Part,
  feet: number,
  body: Physique,
  reach: Direction,
  stood: boolean,
): number | undefined => {
  const top = feet - body.stepUp;
  // Ground it already stands on holds it a little further than ground it is only coming to.
  const bottom = feet + SNAP * body.scale * (stood ? 2 : 1);
  const spread = one.radius * PAW_SPREAD;
  let best = groundBelow(world, one.x, top, bottom);
  for (const offset of [spread, -spread]) {
    const ground = groundBelow(world, one.x + offset, top, bottom);
    if (ground !== undefined && (best === undefined || ground < best)) best = ground;
  }
  if (best !== undefined || reach === 0) return best;
  for (const far of PAW_REACH) {
    const ground = groundBelow(world, one.x + reach * one.radius * far, top, bottom);
    if (ground !== undefined) return ground;
  }
  return undefined;
};

/** The push of its legs on a part standing `sunk` pixels lower than its stance asks. */
const legPush = (one: Part, sunk: number, gravity: number, dt: number): void => {
  if (sunk <= 0) return;
  const push = -(SPRING * SPRING) * sunk - 2 * DAMPING * SPRING * one.vy;
  // Legs push up, never pull down, and no harder than a strong jump.
  one.vy += clamp(push, -gravity * 6, 0) * dt;
};

/**
 * Turns the trunk and head about the middle of the spine. With a `lead`, its front turns that
 * much further and its hips that much less: it twists, and stays where it is as it does.
 */
const rotate = (rig: Rig, angle: number, lead = 0): void => {
  const { hip, middle, chest } = rig;
  const cx = (hip.x + chest.x) / 2;
  const cy = (hip.y + chest.y) / 2;
  const wasX = hip.x + middle.x + chest.x;
  const wasY = hip.y + middle.y + chest.y;
  for (const one of rig.parts) {
    const by = angle * (one === hip ? 1 - lead : one === middle ? 1 : 1 + lead);
    const cos = Math.cos(by);
    const sin = Math.sin(by);
    const dx = one.x - cx;
    const dy = one.y - cy;
    one.x = cx + dx * cos - dy * sin;
    one.y = cy + dx * sin + dy * cos;
  }
  if (lead === 0) return;
  const backX = (wasX - hip.x - middle.x - chest.x) / 3;
  const backY = (wasY - hip.y - middle.y - chest.y) / 3;
  for (const one of rig.parts) {
    one.x += backX;
    one.y += backY;
  }
};

/** The middle of a turn on the spot: its two ends change places, and so does everything else. */
const swapEnds = (walker: Walker): void => {
  const { rig } = walker;
  const cx = (rig.hip.x + rig.chest.x) / 2;
  everyPart(rig, (one) => {
    one.x = 2 * cx - one.x;
    one.px = 2 * cx - one.px;
    one.vx = -one.vx;
  });
  for (const foot of walker.feet) {
    foot.x = 2 * cx - foot.x;
    foot.toX = 2 * cx - foot.toX;
    foot.fromX = 2 * cx - foot.fromX;
    foot.jointX = 2 * cx - foot.jointX;
  }
  walker.face = walker.face === 1 ? -1 : 1;
  walker.roll = -walker.roll;
};

/** How short its trunk is in the middle of a turn. */
const squeezeOf = (turn: number | undefined): number =>
  turn === undefined ? 1 : Math.max(TURN_SQUEEZE, Math.abs(Math.cos(turn * Math.PI)));

/** Looks for a ledge its front paws can hook, falling past it. */
const tryGrab = (world: World, body: Physique, walker: Walker): boolean => {
  const { chest } = walker.rig;
  const x = chest.x + walker.face * (chest.radius + 2);
  const top = groundBelow(world, x, chest.y - chest.radius * 2.4, chest.y + chest.radius * 0.8);
  if (top === undefined) return false;
  // The edge of something, not a dent in a wall: open air over it, and room for a head.
  if (world.solidAt(x, top - body.headRadius * 2) || world.solidAt(chest.x, top - chest.radius)) {
    return false;
  }
  walker.anchor = {
    x,
    y: top,
    rope: Math.max(chest.radius, Math.hypot(chest.x - x, chest.y - top)),
    age: 0,
    climbing: false,
    wall: 0,
    pull: 0,
    beat: 0,
  };
  walker.mode = "hang";
  for (const one of walker.rig.parts) {
    one.vx *= 0.2;
    one.vy *= 0.2;
  }
  return true;
};

/**
 * Looks for a wall its front paws can hold, right in front of its chest: something solid from
 * over its head to under its hips (the side of a box, the edge of the window), not the end of a
 * thin thing.
 */
const tryCling = (world: World, body: Physique, walker: Walker, side: 1 | -1): boolean => {
  const { chest } = walker.rig;
  let surface: number | undefined;
  for (let reach = 0; reach <= chest.radius + 4 && surface === undefined; reach++) {
    if (world.solidAt(chest.x + side * reach, chest.y)) surface = chest.x + side * reach;
  }
  if (surface === undefined) return false;
  const inside = surface + side * (WALL_DEPTH - 1);
  for (let dy = -body.height * 0.6; dy <= body.height * 0.5; dy += 3) {
    if (!world.solidAt(inside, chest.y + dy)) return false;
  }
  const x = surface - side;
  // Its paws take hold over its head: it hangs from them at a leg's length.
  const y = chest.y - body.leg * 0.9;
  walker.anchor = {
    x,
    y,
    rope: Math.hypot(chest.x - x, chest.y - y),
    age: 0,
    climbing: false,
    wall: side,
    pull: 0,
    beat: 0,
  };
  walker.mode = "cling";
  for (const one of walker.rig.parts) {
    one.vx *= 0.2;
    one.vy *= 0.2;
  }
  return true;
};

/**
 * Its hold on a wall, each move: it climbs in short bursts when asked up (while there is wall
 * over its paws and room for its head), slides when asked down, and keeps its hind end against
 * the wall under it.
 */
const cling = (
  walker: Walker,
  anchor: Anchor,
  input: Input,
  world: World,
  body: Physique,
  dt: number,
): void => {
  const { hip, middle, chest } = walker.rig;
  const pace = Math.sqrt(body.scale);
  anchor.pull = 0;
  if (input.up && !input.down) {
    anchor.beat += dt;
    const headroom = !world.solidAt(
      anchor.x - anchor.wall * chest.radius,
      anchor.y - body.neck - body.headRadius * 2,
    );
    if (anchor.beat % BURST_EVERY < BURST_SECONDS && headroom) {
      anchor.y -= WALL_CLIMB * pace * dt;
      anchor.pull = 1;
    }
  } else {
    anchor.beat = 0;
    if (input.down) {
      anchor.y += WALL_SLIDE * pace * dt;
      anchor.pull = -1;
    }
  }
  // Its hind end hangs under its chest and is held in against the wall; one that is not under
  // it yet (it took hold lying level) swings down first.
  const near = anchor.x - anchor.wall * hip.radius;
  const under = clamp((hip.y - chest.y) / body.segment, 0, 1);
  hip.vx += ((near - hip.x) * 12 - hip.vx) * under;
  middle.vx += ((near - middle.x) * 12 - middle.vx) * under;
  if (anchor.pull < 0) {
    // Sliding, its claws drag: it comes down no faster than its paws do.
    for (const one of walker.rig.parts) one.vy = Math.min(one.vy, WALL_SLIDE * pace);
  }
};

/**
 * The top of the wall it clings to, when its paws have come over it: the edge of a ledge there is
 * room to climb onto. Undefined when the wall is simply gone.
 */
const topOf = (world: World, body: Physique, anchor: Anchor): number | undefined => {
  const x = anchor.x + anchor.wall * WALL_DEPTH;
  const top = groundBelow(world, x, anchor.y, anchor.y + body.radius * 3);
  if (top === undefined || world.solidAt(x, top - body.headRadius * 2)) return undefined;
  return top;
};

/** One small move of the whole body. */
const move = (
  walker: Walker,
  input: Input,
  jump: boolean,
  world: World,
  body: Physique,
  dt: number,
): void => {
  const { rig, carriage } = walker;
  const { hip, middle, chest, head } = rig;
  const s = body.scale;
  const held = walker.pin !== undefined;
  const anchor = walker.anchor;
  const turning = walker.turn !== undefined;
  const squeeze = squeezeOf(walker.turn);

  // ——— What its legs stand on ———
  const legs = !held && anchor === undefined;
  const moving: Direction =
    input.dir !== 0 && input.dir === walker.face && !turning ? input.dir : 0;
  const hipRest = hip.y + carriage.hip * s;
  const chestRest = chest.y + carriage.chest * s;
  // The sag of a spring under gravity is taken off, so it stands at the height asked for.
  const sag = body.gravity / (SPRING * SPRING);
  walker.hipGround = legs
    ? feel(world, hip, hipRest, body, moving, walker.hipGround !== undefined)
    : undefined;
  walker.chestGround = legs
    ? feel(world, chest, chestRest, body, moving, walker.chestGround !== undefined)
    : undefined;
  const hipOn = walker.hipGround !== undefined;
  const chestOn = walker.chestGround !== undefined;
  const grounded = hipOn || chestOn;

  // ——— What it wants ———
  if (grounded && !turning && input.dir !== 0 && input.dir !== walker.face) walker.turn = 0;
  const backing = input.back === true && !turning;
  const want = backing ? -walker.face * body.walk * 0.6 : moving * body.walk;
  if (grounded) {
    for (const one of rig.parts) one.vx = approach(one.vx, want, body.accel * dt);
  } else if (input.dir !== 0 && !held && anchor === undefined) {
    for (const one of rig.parts)
      one.vx = approach(one.vx, input.dir * body.walk, body.airAccel * dt);
  }
  if (jump && legs && (grounded || walker.coyote > 0)) {
    const speed = body.jump * clamp(input.spring ?? 1, 0.3, 1);
    everyPart(rig, (one) => {
      one.vy = -speed;
    });
    walker.coyote = 0;
    walker.turn = undefined;
    walker.leapt = hip.y;
    walker.fall = 0;
  }

  // ——— Gravity, and its legs against it ———
  const firm = carriage.tone > 0.6;
  for (const one of rig.parts) one.vy += body.gravity * dt;
  if (hipOn !== chestOn && firm && legs) {
    // One end over a gap: the other holds on, and it sinks slowly rather than drops.
    const loose = hipOn ? chest : hip;
    const held = hipOn ? hip : chest;
    loose.vy -= body.gravity * dt * 0.45;
    if (want === 0 && !input.up && walker.scramble <= 0) {
      // Going nowhere, it leans over the edge: that end hangs a little way down and stays there.
      const lean = held.y + body.leg * LEAN - loose.y;
      loose.vy += (-body.gravity * 0.55 + 90 * lean - 16 * loose.vy) * dt;
      if (
        hipOn &&
        Math.abs(chest.x - hip.x) < body.segment &&
        lean > body.leg * LEAN + body.segment * 1.5
      ) {
        // Reared up, its front straight over its hind legs (stepping off a wall at its foot):
        // it comes down forwards onto all fours.
        chest.vx = walker.face * COME_DOWN * Math.sqrt(s);
        head.vx = chest.vx;
      }
    }
    if (input.up || walker.scramble > 0) {
      // It pulls that end back up: its legs kick against whatever is there.
      for (const one of hipOn ? [chest, head] : [hip, middle]) {
        one.vy = approach(
          one.vy - body.gravity * dt * 0.55,
          -CLIMB_SPEED * Math.sqrt(s),
          9000 * dt,
        );
      }
    }
  }
  // Lying down its legs are folded away: its trunk rests on the ground itself, and nothing
  // pushes it about.
  const folded = carriage.legs === "tuck";
  if (walker.hipGround !== undefined && !folded) {
    legPush(hip, hipRest + sag - walker.hipGround, body.gravity, dt);
  }
  if (walker.chestGround !== undefined && !folded) {
    legPush(chest, chestRest + sag - walker.chestGround, body.gravity, dt);
  }

  // ——— Hanging from a ledge ———
  if (anchor !== undefined && anchor.climbing) {
    const goalX = anchor.x + walker.face * chest.radius * 0.6;
    const goalY = anchor.y - carriage.chest * s - 1;
    const dx = goalX - chest.x;
    const dy = goalY - chest.y;
    const far = Math.hypot(dx, dy);
    const speed = Math.min(far * 12, CLIMB_SPEED * Math.sqrt(s));
    if (far > 1e-3) {
      chest.vx = (dx / far) * speed;
      chest.vy = (dy / far) * speed;
      head.vx = chest.vx;
      head.vy = chest.vy;
    }
    anchor.rope = Math.max(anchor.rope, far + 1);
  }
  if (anchor !== undefined && anchor.wall !== 0) cling(walker, anchor, input, world, body, dt);

  // ——— Moving ———
  for (const one of rig.parts) {
    if (one.vy > body.maxFall) one.vy = body.maxFall;
    const speed = Math.hypot(one.vx, one.vy);
    if (speed > TOP_SPEED) {
      one.vx *= TOP_SPEED / speed;
      one.vy *= TOP_SPEED / speed;
    }
    one.px = one.x;
    one.py = one.y;
    one.x += one.vx * dt;
    one.y += one.vy * dt;
    one.touching = false;
    one.buried = false;
    one.clear = held || !anythingNear(world, one.x, one.y, one.radius + 3);
  }

  // (Lying down it has no feet under it: there its trunk holds on where it touches.)
  const still =
    legs &&
    carriage.legs !== "tuck" &&
    want === 0 &&
    !turning &&
    !input.up &&
    walker.scramble <= 0 &&
    walker.mode === "ground";
  const stands = hipOn ? hip : chestOn ? chest : undefined;
  const footing = still && stands !== undefined && Math.abs(stands.vx) < 45 ? stands : undefined;

  // In the air it turns itself the right way up; fallen on its side, it rolls back onto its feet.
  const fallen = walker.mode === "ground" && !grounded;
  let spun = 0;
  if (!grounded && !held && anchor === undefined && (fallen || walker.airtime > 0.05)) {
    readSpine(walker);
    const angle = Math.atan2(spine.y, spine.x);
    const upright = walker.face > 0 ? 0 : Math.PI;
    // A leap it steers at once; a fall takes it a moment longer to turn itself round in.
    const rate = (fallen ? RIGHTING * 0.5 : walker.fall > 0 ? RIGHTING_FALLEN : RIGHTING) * dt;
    const off = wrapAngle(upright - angle);
    const by = clamp(off, -rate, rate);
    // Fallen rather than jumped, its front comes round first and its hind end follows.
    rotate(rig, by, walker.fall > 0 && Math.abs(off) > TWIST_FROM ? TWIST : 0);
    spun = by / dt;
  }
  walker.spin += (spun - walker.spin) * Math.min(1, 14 * dt);

  // ——— Holding its shape ———
  const bend = 0.03 + 0.55 * carriage.tone;
  const neck = 0.05 + 0.3 * carriage.tone;
  const length = body.segment * carriage.span * squeeze;
  const side = walker.roll >= 0 ? 1 : -1;
  // An arched back brings its ends that much nearer each other.
  const arch = clamp(carriage.arch * s, -length * 0.6, length * 0.6);
  const reach = 2 * Math.sqrt(length * length - arch * arch);
  for (let round = 0; round < ROUNDS; round++) {
    tie(hip, middle, length, 1);
    // Pulling itself up by its front paws, its chest leads and the rest of it is dragged along.
    const leads = anchor !== undefined && (anchor.climbing || anchor.wall !== 0);
    tie(middle, chest, length, 1, false, leads ? 1 : 0.5);
    // Its back resists folding, as much as it is tense, and holds its middle up between its ends.
    tie(hip, chest, reach * 0.97, bend, true);
    readSpine(walker);
    const bellyX = -spine.y * side;
    const bellyY = spine.x * side;
    const straight = carriage.tone * 0.5;
    middle.x += ((hip.x + chest.x) / 2 - bellyX * arch - middle.x) * straight;
    middle.y += ((hip.y + chest.y) / 2 - bellyY * arch - middle.y) * straight;

    // Its head, held where its stance carries it: level with the world on its feet, with its
    // spine when it tumbles, hangs or climbs.
    const upright = held ? 1 : clamp(bellyY * 1.5, 0, 1);
    const hx = carriage.headX * s * squeeze;
    const hy = carriage.headY * s;
    const alongX = chest.x + spine.x * hx + bellyX * hy;
    const alongY = chest.y + spine.y * hx + bellyY * hy;
    // In the hand it hangs any way up, and still looks where its legs point.
    const levelX = chest.x + (held ? side : walker.face) * hx;
    const levelY = chest.y + hy;
    head.x += (alongX + (levelX - alongX) * upright - head.x) * neck;
    head.y += (alongY + (levelY - alongY) * upright - head.y) * neck;
    const hdx = head.x - chest.x;
    const hdy = head.y - chest.y;
    const stretch = Math.hypot(hdx, hdy);
    const most = body.neck * 1.25;
    if (stretch > most && walker.pin?.part === head) {
      // Held by the head: the rest of it hangs from its neck.
      chest.x = head.x - (hdx / stretch) * most;
      chest.y = head.y - (hdy / stretch) * most;
    } else if (stretch > most) {
      head.x = chest.x + (hdx / stretch) * most;
      head.y = chest.y + (hdy / stretch) * most;
    }

    // Standing still, its feet do not slide: the end it stands on stays over them, whatever the
    // rest of it does (sitting up, lying down, purring).
    if (footing !== undefined) footing.x = footing.px;

    if (walker.pin !== undefined) {
      walker.pin.part.x = walker.pin.x;
      walker.pin.part.y = walker.pin.y;
    }
    if (anchor !== undefined) {
      const dx = chest.x - anchor.x;
      const dy = chest.y - anchor.y;
      const far = Math.hypot(dx, dy);
      if (far > anchor.rope) {
        chest.x = anchor.x + (dx / far) * anchor.rope;
        chest.y = anchor.y + (dy / far) * anchor.rope;
      }
    }

    // Against the world, last: nothing ends a round inside it. In the last round twice over, for
    // a part wedged in a corner.
    for (let pass = round === ROUNDS - 1 ? 2 : 1; pass > 0; pass--) {
      for (const one of rig.parts) {
        if (one.clear) continue;
        const hit = overlap(world, one.x, one.y, one.radius);
        if (hit === undefined) continue;
        one.x += hit.nx * hit.depth;
        one.y += hit.ny * hit.depth;
        one.touching = true;
        one.nx = hit.nx;
        one.ny = hit.ny;
        if (hit.buried) one.buried = true;
      }
    }
  }

  // ——— What that made of its speed ———
  walker.blocked = 0;
  // In the hand the air slows its swinging, so it comes to hang still.
  const drag = held ? Math.max(0, 1 - HELD_DRAG * dt) : 1;
  const holdsOn = carriage.grip || (grounded && input.dir === 0);
  for (const one of rig.parts) {
    one.vx = ((one.x - one.px) / dt) * drag;
    one.vy = ((one.y - one.py) / dt) * drag;
    if (one.buried) {
      // Coming out of something it ended up in: it does not shoot out.
      one.vx = 0;
      one.vy = 0;
      continue;
    }
    if (!one.touching) continue;
    const into = one.vx * one.nx + one.vy * one.ny;
    if (into < 0) {
      one.vx -= into * one.nx;
      one.vy -= into * one.ny;
    }
    if (input.dir !== 0 && one.nx * input.dir < -0.6 && one !== rig.middle)
      walker.blocked = input.dir;
    // Along a floor it lies on: it slides to a stop, or holds on and does not slide at all. A
    // wall it brushes past does not slow it.
    if (one.ny > -0.5) continue;
    const alongX = -one.ny;
    const alongY = one.nx;
    const slide = one.vx * alongX + one.vy * alongY;
    if (holdsOn && Math.abs(slide) < 90) {
      one.x -= alongX * slide * dt;
      one.y -= alongY * slide * dt;
      one.vx -= alongX * slide;
      one.vy -= alongY * slide;
    } else {
      const lost = slide * Math.min(1, SLIDE * dt);
      one.vx -= alongX * lost;
      one.vy -= alongY * lost;
    }
  }

  // Its joints are not loose hinges: what swings of it against the rest of it soon stops.
  const meanX = (hip.vx + middle.vx + chest.vx) / 3;
  const meanY = (hip.vy + middle.vy + chest.vy) / 3;
  const stiff = Math.min(1, JOINTS * dt);
  for (const one of [hip, middle, chest]) {
    // What stands or lies on something is held by that, not by its joints.
    if (one.touching || (one === hip && hipOn) || (one === chest && chestOn)) continue;
    one.vx += (meanX - one.vx) * stiff;
    one.vy += (meanY - one.vy) * stiff;
  }

  // ——— The wall, the ledge ———
  if (anchor !== undefined && anchor.wall !== 0) {
    const side = anchor.wall;
    anchor.age = anchor.pull === 0 ? anchor.age + dt : 0;
    const top = world.solidAt(anchor.x + side * WALL_DEPTH, anchor.y)
      ? undefined
      : topOf(world, body, anchor);
    const lost = top === undefined && !world.solidAt(anchor.x + side * WALL_DEPTH, anchor.y);
    // Sliding down, it lets go once there is something under its hind paws.
    const down =
      input.down &&
      groundBelow(world, hip.x, hip.y, hip.y + hip.radius + body.leg * 0.6) !== undefined;
    if (top !== undefined) {
      // Its paws are over the top: from here it pulls itself up, as onto any ledge.
      const x = anchor.x + side * WALL_DEPTH;
      walker.anchor = {
        x,
        y: top,
        rope: Math.max(anchor.rope, Math.hypot(chest.x - x, chest.y - top) + 1),
        age: 0,
        climbing: true,
        wall: 0,
        pull: 0,
        beat: 0,
      };
    } else if (input.jump && !lost) {
      // It kicks off the wall: up and away from it, turning to face where it goes.
      const speed = body.jump * clamp(input.spring ?? 0.7, 0.3, 1);
      everyPart(rig, (one) => {
        one.vx = -side * body.jump * KICK;
        one.vy = -speed;
      });
      walker.anchor = undefined;
      walker.noGrab = 0.35;
      walker.face = side === 1 ? -1 : 1;
      walker.leapt = hip.y;
    } else if (lost || down || input.dir === -side || anchor.age > CLING_SECONDS) {
      // Coming off the wall, it turns its back to it.
      walker.anchor = undefined;
      walker.noGrab = 0.5;
      walker.face = side === 1 ? -1 : 1;
    }
  } else if (anchor !== undefined) {
    anchor.age += dt;
    const lost = !world.solidAt(anchor.x, anchor.y + 1);
    const over =
      chest.y + chest.radius < anchor.y && Math.abs(chest.x - anchor.x) < chest.radius * 2;
    if (anchor.climbing && over) {
      // Its front is up: its hind end scrambles after it.
      walker.anchor = undefined;
      walker.scramble = SCRAMBLE_SECONDS;
      walker.noGrab = 0.4;
    } else if (lost || input.down || input.dir === -walker.face || anchor.age > HANG_SECONDS) {
      walker.anchor = undefined;
      walker.noGrab = 0.5;
    } else if (input.up || input.jump) {
      anchor.climbing = true;
    }
  }

  // ——— Where that leaves it ———
  const lying = !grounded && rig.parts.some((one) => one.touching && one.ny < -0.5);
  if (held) walker.mode = "held";
  else if (walker.anchor !== undefined) walker.mode = walker.anchor.wall !== 0 ? "cling" : "hang";
  else if ((grounded || lying) && hip.vy + chest.vy > -120) {
    if (walker.mode === "air" && walker.airtime > 0.08) {
      walker.landed = Math.max(walker.vy, 1);
      walker.squash = Math.max(walker.squash, clamp(walker.vy / body.maxFall, 0, 1));
    }
    walker.mode = "ground";
  } else walker.mode = "air";

  if (walker.mode === "ground") {
    walker.coyote = 0.1;
    walker.airtime = 0;
  } else {
    walker.coyote = Math.max(0, walker.coyote - dt);
    walker.airtime += dt;
  }
  if (walker.mode !== "air") {
    walker.leapt = undefined;
    walker.fall = 0;
  } else if (walker.leapt === undefined) {
    walker.fall += dt;
  } else if (hip.y > walker.leapt + body.height) {
    // Well below where it took off: from here on it is falling.
    walker.leapt = undefined;
  }
  walker.vx = (hip.vx + chest.vx) / 2;
  walker.vy = (hip.vy + chest.vy) / 2;

  if (
    walker.mode === "air" &&
    body.ledgeGrab &&
    walker.noGrab <= 0 &&
    walker.vy > -140 &&
    // Going that way, or grabbing at whatever passes in front of it.
    (input.dir === 0 ? input.grab === true : input.dir === walker.face)
  ) {
    tryGrab(world, body, walker);
  }
  if (
    walker.mode === "air" &&
    body.ledgeGrab &&
    walker.noGrab <= 0 &&
    input.grab === true &&
    input.dir !== 0 &&
    input.dir === walker.face &&
    // Not on the way up from the ground: a jump at a wall takes hold where it carries it.
    walker.vy > -body.jump * TAKES_HOLD
  ) {
    tryCling(world, body, walker, input.dir);
  }
};

/**
 * The tail. Each part of it hangs from the one before at the angle the cat means (lifted from the
 * rump, curling towards the tip, swaying), and where that would take it into the ground it bends
 * up just enough to lie along it instead.
 *
 * On its feet the tail follows that shape smoothly, with no swing of its own: whatever the ground
 * is like under it, it comes to rest and stays there. In the air and in the hand it is a loose
 * chain that trails and swings behind the body; while the body turns itself round in the air, it
 * swings the other way.
 */
const swishTail = (walker: Walker, world: World, body: Physique, dt: number): void => {
  const { rig, carriage } = walker;
  const s = body.scale;
  readSpine(walker);
  const side = walker.roll >= 0 ? 1 : -1;
  const backX = -spine.x;
  const backY = -spine.y;
  const upX = spine.y * side;
  const upY = -spine.x * side;
  let fromX = rig.hip.x + backX * rig.hip.radius * 0.85 + upX * rig.hip.radius * 0.25;
  let fromY = rig.hip.y + backY * rig.hip.radius * 0.85 + upY * rig.hip.radius * 0.25;
  const length = TAIL_SEGMENT * s;
  const sway = Math.sin(walker.clock * carriage.tailBeat * Math.PI) * carriage.tailSway;
  const loose = walker.mode === "air" || walker.mode === "held";
  const hold = 0.05 + 0.22 * carriage.tone;
  const counter = walker.mode === "air" ? clamp(-walker.spin * 0.03, -0.5, 0.5) : 0;
  // The tail is as thick as it is drawn: it lies across the cracks between letters.
  const thick = 1.6 * s;
  const under = (x: number, y: number): boolean =>
    world.solidAt(x, y) || world.solidAt(x - thick, y) || world.solidAt(x + thick, y);
  for (let i = 0; i < rig.tail.length; i++) {
    const one = rig.tail[i] as Part;
    const wasX = one.x;
    const wasY = one.y;
    // The way this part points from the one before: lifted from the rump, curling more towards
    // the tip.
    const angle = carriage.tailLift * 1.35 + carriage.tailCurl * i * 0.42 + sway * (0.12 + i * 0.1);
    let dirX = backX * Math.cos(angle) + upX * Math.sin(angle);
    let dirY = backY * Math.cos(angle) + upY * Math.sin(angle);
    if (counter !== 0) {
      const by = counter * (i + 1);
      const x = dirX * Math.cos(by) - dirY * Math.sin(by);
      dirY = dirX * Math.sin(by) + dirY * Math.cos(by);
      dirX = x;
    }
    if (loose) {
      // A loose chain: it keeps its speed, falls, and is only drawn towards its shape.
      one.x += (wasX - one.px) * TAIL_GLIDE;
      one.y += (wasY - one.py) * TAIL_GLIDE + body.gravity * 0.3 * dt * dt;
      one.x += (fromX + dirX * length - one.x) * hold;
      one.y += (fromY + dirY * length - one.y) * hold;
    } else {
      if (under(fromX + dirX * length, fromY + dirY * length)) {
        // Into the ground: it turns upwards, by the least that clears it.
        const turn = dirX >= 0 ? -1 : 1;
        let clear = 0;
        let blocked = 0;
        for (let step = 1; step <= 12 && clear === 0; step++) {
          const by = step * 0.26 * turn;
          const x = fromX + (dirX * Math.cos(by) - dirY * Math.sin(by)) * length;
          const y = fromY + (dirX * Math.sin(by) + dirY * Math.cos(by)) * length;
          if (under(x, y)) blocked = by;
          else clear = by;
        }
        if (clear !== 0) {
          for (let halving = 0; halving < 5; halving++) {
            const by = (clear + blocked) / 2;
            const x = fromX + (dirX * Math.cos(by) - dirY * Math.sin(by)) * length;
            const y = fromY + (dirX * Math.sin(by) + dirY * Math.cos(by)) * length;
            if (under(x, y)) blocked = by;
            else clear = by;
          }
          const x = dirX * Math.cos(clear) - dirY * Math.sin(clear);
          dirY = dirX * Math.sin(clear) + dirY * Math.cos(clear);
          dirX = x;
        }
      }
      one.x += (fromX + dirX * length - one.x) * TAIL_FOLLOW;
      one.y += (fromY + dirY * length - one.y) * TAIL_FOLLOW;
    }
    // Always the same length of tail from the part before.
    const dx = one.x - fromX;
    const dy = one.y - fromY;
    const far = Math.hypot(dx, dy);
    if (far > 1e-4) {
      one.x = fromX + (dx / far) * length;
      one.y = fromY + (dy / far) * length;
    }
    one.px = wasX;
    one.py = wasY;
    fromX = one.x;
    fromY = one.y;
  }
};

/** Eases the stance it is in towards the one asked for. */
export const carry = (walker: Walker, to: Carriage, dt: number, rate = 9): void => {
  const now = walker.carriage;
  const share = Math.min(1, rate * dt);
  let moved = now.legs !== to.legs || now.grip !== to.grip;
  const ease = (
    key: "hip" | "chest" | "span" | "tone" | "headX" | "headY" | "tailLift" | "tailCurl" | "arch",
  ) => {
    const gap = to[key] - now[key];
    if (Math.abs(gap) > 0.02) moved = true;
    now[key] += gap * share;
  };
  ease("hip");
  ease("chest");
  ease("span");
  ease("tone");
  ease("headX");
  ease("headY");
  ease("tailLift");
  ease("tailCurl");
  ease("arch");
  now.tailSway = to.tailSway;
  now.tailBeat = to.tailBeat;
  now.legs = to.legs;
  now.grip = to.grip;
  if (moved) rouse(walker);
};

/** One step of the physics, `dt` seconds long. */
export const stepWalker = (
  walker: Walker,
  input: Input,
  world: World,
  body: Physique,
  dt: number,
): void => {
  walker.noGrab = Math.max(0, walker.noGrab - dt);
  walker.scramble = Math.max(0, walker.scramble - dt);
  walker.squash = Math.max(0, walker.squash - dt / SQUASH_SECONDS);
  walker.clock += dt;
  const { rig } = walker;

  if (input.dir !== 0 || input.jump || input.up || input.down || walker.pin !== undefined) {
    rouse(walker);
  }
  if (walker.resting) {
    // Lying still on something that is still there: only its tail moves.
    swishTail(walker, world, body, dt);
    stepFeet(walker, world, body, dt);
    return;
  }

  if (walker.turn !== undefined) {
    const before = walker.turn;
    walker.turn += dt / TURN_SECONDS;
    if (before < 0.5 && walker.turn >= 0.5) swapEnds(walker);
    if (walker.turn >= 1) walker.turn = undefined;
  }

  // A fast body moves in several small moves, so it never passes through a thin floor.
  let fastest = 0;
  for (const one of rig.parts) fastest = Math.max(fastest, Math.hypot(one.vx, one.vy));
  const moves = clamp(Math.ceil((fastest * dt) / (body.radius * 0.45)), 1, 5);
  for (let i = 0; i < moves; i++)
    move(walker, input, input.jump && i === 0, world, body, dt / moves);
  swishTail(walker, world, body, dt);

  // Its facing follows its body; its legs come round under it when it has turned over.
  const { hip, chest } = rig;
  const lean = chest.x - hip.x;
  if (walker.turn === undefined && Math.abs(lean) > body.segment * 0.6)
    walker.face = lean > 0 ? 1 : -1;
  if (walker.pin === undefined) walker.roll = approach(walker.roll, walker.face, 9 * dt);

  // The box it would stand in: its feet on the ground under the lower of its ends.
  const { carriage } = walker;
  const s = body.scale;
  const feet = Math.max(
    walker.hipGround ?? hip.y + carriage.hip * s,
    walker.chestGround ?? chest.y + carriage.chest * s,
  );
  walker.x = walker.face > 0 ? hip.x - hip.radius : hip.x + hip.radius - body.width;
  walker.y = feet - body.height;
  if (walker.mode === "ground") walker.stride += Math.abs(walker.vx) * dt;
  stepFeet(walker, world, body, dt);

  // Still for a while on the ground: it rests until something stirs it.
  let quiet = walker.mode === "ground" && walker.turn === undefined && walker.scramble <= 0;
  for (const one of rig.parts) {
    if (Math.abs(one.x - one.restX) > REST_SLACK || Math.abs(one.y - one.restY) > REST_SLACK) {
      quiet = false;
    }
  }
  if (!quiet) {
    for (const one of rig.parts) {
      one.restX = one.x;
      one.restY = one.y;
    }
  }
  walker.still = quiet ? walker.still + dt : 0;
  if (walker.still >= REST_AFTER) {
    walker.resting = true;
    for (const one of rig.parts) {
      one.vx = 0;
      one.vy = 0;
    }
    walker.vx = 0;
    walker.vy = 0;
  }
};

/** The box around every round part of it (not its tail): what the pointer can touch. */
export const reachOf = (
  walker: Walker,
): { x: number; y: number; width: number; height: number } => {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const one of walker.rig.parts) {
    left = Math.min(left, one.x - one.radius);
    top = Math.min(top, one.y - one.radius);
    right = Math.max(right, one.x + one.radius);
    bottom = Math.max(bottom, one.y + one.radius);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
};
