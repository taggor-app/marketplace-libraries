/**
 * Cat toys: what a cat pulls out, chases and bats about, and the visitor can pick up and throw.
 * Each toy is a kind (a plain definition: its size, how it bounces and rolls, how it draws) and a
 * state (where it is, how fast it goes, how old it is).
 *
 * Kinds are data, so a new toy is a definition in `kinds.ts`; the engine never asks which kind a
 * toy is.
 */
import { freePlace, touches, type World } from "../world/world";
import type { Pen } from "../core/pen";

export interface ToyKind {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** Share of its speed it keeps bouncing off something. */
  readonly bounce: number;
  /** How quickly it slows down sliding on the ground, per second. */
  readonly friction: number;
  /** It rolls (turns with its speed) rather than slides. */
  readonly rolls: boolean;
  /** Share of gravity that pulls it (a feather: little). */
  readonly gravity: number;
  /** How quickly the air slows it, per second (a feather: a lot). */
  readonly drag: number;
  /** Seconds more it stays each time the visitor picks it up, when it does not stay for good. */
  readonly linger: number;
  /** Draws it around its center, already turned by its angle. */
  draw(pen: Pen, toy: Toy): void;
}

/** A kind with sensible defaults for everything but its name, size and drawing. */
export const defineToy = (
  kind: Pick<ToyKind, "name" | "width" | "height" | "draw"> & Partial<ToyKind>,
): ToyKind => ({
  bounce: 0.3,
  friction: 4,
  rolls: false,
  gravity: 1,
  drag: 0,
  linger: 0,
  ...kind,
});

export type ToyMode = "free" | "held";

export interface Toy {
  readonly key: string;
  readonly kind: ToyKind;
  /** The component it belongs to: it leaves the page with it. */
  readonly cast: string;
  readonly width: number;
  readonly height: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  turn: number;
  /** The way it points. */
  face: 1 | -1;
  mode: ToyMode;
  /** Seconds since it appeared. */
  age: number;
  /** Seconds it lasts. */
  life: number;
  /** Seconds it has lain still on the ground; past `SLEEP_AFTER` it sleeps (see `doze`). */
  still: number;
  /** The cat that pulled it out, if any. */
  readonly owner: string | undefined;
}

export const newToy = (
  key: string,
  kind: ToyKind,
  cast: string,
  x: number,
  y: number,
  options: { readonly owner?: string; readonly life?: number } = {},
): Toy => ({
  key,
  kind,
  cast,
  width: kind.width,
  height: kind.height,
  x,
  y,
  vx: 0,
  vy: 0,
  angle: 0,
  turn: 0,
  face: 1,
  mode: "free",
  age: 0,
  life: options.life ?? Infinity,
  still: 0,
  owner: options.owner,
});

/** Gravity on toys, px/s², before a kind's share. */
export const TOY_GRAVITY = 1700;
const MAX_FALL = 1000;
/** Below this speed a landing does not bounce. */
const REST_SPEED = 90;

export const toyFits = (world: World, toy: Toy, x: number, y: number): boolean =>
  !touches(world, x, y, toy.width, toy.height);

export const toyResting = (world: World, toy: Toy): boolean =>
  !toyFits(world, toy, toy.x, toy.y + 1);

/** One step of a free toy's flight, bounce and slide, a pixel at a time. */
export const stepToy = (toy: Toy, world: World, dt: number): void => {
  if (toy.mode !== "free") return;
  const { kind } = toy;

  toy.vy = Math.min(toy.vy + TOY_GRAVITY * kind.gravity * dt, MAX_FALL);
  if (kind.drag > 0) {
    const keep = Math.max(0, 1 - kind.drag * dt);
    toy.vx *= keep;
    toy.vy *= keep;
  }

  let left = Math.abs(toy.vx * dt);
  const sx = Math.sign(toy.vx);
  while (left > 0) {
    const step = Math.min(1, left) * sx;
    left -= Math.abs(step);
    if (toyFits(world, toy, toy.x + step, toy.y)) {
      toy.x += step;
      continue;
    }
    toy.vx = -toy.vx * kind.bounce;
    break;
  }

  left = Math.abs(toy.vy * dt);
  const sy = Math.sign(toy.vy);
  while (left > 0) {
    const step = Math.min(1, left) * sy;
    left -= Math.abs(step);
    if (toyFits(world, toy, toy.x, toy.y + step)) {
      toy.y += step;
      continue;
    }
    // A real landing bounces; lying on the floor, gravity only presses it down.
    toy.vy = sy < 0 || toy.vy > REST_SPEED ? -toy.vy * kind.bounce : 0;
    break;
  }

  if (kind.gravity > 0 && toyResting(world, toy) && toy.vy >= 0) {
    toy.vx *= Math.max(0, 1 - kind.friction * dt);
    if (Math.abs(toy.vx) < 2) toy.vx = 0;
    toy.turn = kind.rolls ? toy.vx / (toy.width / 2) : toy.turn * Math.max(0, 1 - 10 * dt);
  }
  toy.angle += toy.turn * dt;
};

/** Seconds a toy lies still before it sleeps, and between its checks while asleep. */
export const SLEEP_AFTER = 0.5;
const SLEEP_CHECK = 0.25;

/**
 * Sleeping toys: one lying still on the ground is not simulated, which is most toys most of the
 * time. It checks now and then that it still has ground under it, and anything that gives it a
 * speed (a throw, a swat) wakes it.
 */
export const asleep = (toy: Toy): boolean =>
  toy.still >= SLEEP_AFTER && toy.vx === 0 && toy.vy === 0;

export const wake = (toy: Toy): void => {
  toy.still = 0;
};

/**
 * Counts how long a toy has lain still, after its step. Asleep, it only counts, and a few times a
 * second checks the ground under it is still there. Returns whether it sleeps now.
 */
export const doze = (toy: Toy, world: World, dt: number): boolean => {
  if (asleep(toy)) {
    const before = Math.floor((toy.still - SLEEP_AFTER) / SLEEP_CHECK);
    toy.still += dt;
    const after = Math.floor((toy.still - SLEEP_AFTER) / SLEEP_CHECK);
    if (after !== before && !toyResting(world, toy)) wake(toy);
    return asleep(toy);
  }
  const resting = Math.abs(toy.vx) < 1 && Math.abs(toy.vy) < 1 && toyResting(world, toy);
  toy.still = resting ? toy.still + dt : 0;
  if (toy.still >= SLEEP_AFTER) {
    toy.vx = 0;
    toy.vy = 0;
    toy.turn = 0;
  }
  return asleep(toy);
};

/** Lets go of a toy with a speed, out of the pointer's hand. */
export const launch = (toy: Toy, world: World, vx: number, vy: number): void => {
  toy.mode = "free";
  toy.still = 0;
  toy.vx = vx;
  toy.vy = vy;
  toy.turn = vx / 40;
  if (vx !== 0) toy.face = vx > 0 ? 1 : -1;
  unstickToy(world, toy);
};

/** Moves a toy out of anything solid it ended up in; false when it is buried. */
export const unstickToy = (world: World, toy: Toy): boolean => {
  const place = freePlace(world, toy.width, toy.height, toy.x, toy.y);
  if (place === undefined) return false;
  toy.x = place.x;
  toy.y = place.y;
  return true;
};
