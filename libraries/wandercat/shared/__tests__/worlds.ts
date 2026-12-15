/** Worlds and loops the tests share. */
import {
  carry,
  moveTo,
  newWalker,
  STANDING,
  stepWalker,
  STILL,
  type Carriage,
  type Input,
  type Physique,
  type Walker,
} from "../body/body";
import { catBody } from "../cat/cat";
import type { Rect } from "../core/shapes";
import { STEP } from "../theater/scene";
import { EMPTY, Grid, walled, type World } from "../world/world";

/** A room: walls at 0 and `width`, the floor at `floor`. */
export const room = (width = 400, floor = 200): World =>
  walled(EMPTY, { left: 0, right: width, bottom: floor });

/** A room with boxes in it (each solid). */
export const roomWith = (boxes: readonly Rect[], width = 400, floor = 200): World => {
  const grid = Grid.covering({ x: 0, y: 0, width, height: floor }, 1);
  for (const box of boxes) {
    grid.paint({
      bounds: box,
      contains: (x, y) =>
        x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height,
    });
  }
  return walled(grid, { left: 0, right: width, bottom: floor });
};

/** A cat's body of the usual size. */
export const AVERAGE_BODY: Physique = catBody(1);

/** A walker standing with its feet on `floor`, its box's left edge at `x`. */
export const standingAt = (x: number, body: Physique = AVERAGE_BODY, floor = 200): Walker => {
  const walker = newWalker(x, floor - body.height, body);
  moveTo(walker, x, floor - body.height);
  return walker;
};

/** Runs the physics for `seconds`, asking `input` for each step, in the stance `carriage`. */
export const simulate = (
  walker: Walker,
  world: World,
  seconds: number,
  input: (t: number) => Input = () => STILL,
  body: Physique = AVERAGE_BODY,
  each?: (t: number) => void,
  carriage: Carriage = STANDING,
): void => {
  for (let t = 0; t < seconds; t += STEP) {
    carry(walker, carriage, STEP);
    stepWalker(walker, input(t), world, body, STEP);
    each?.(t);
  }
};

export const right: Input = { dir: 1, jump: false, up: false, down: false };
export const left: Input = { dir: -1, jump: false, up: false, down: false };
export const jump: Input = { dir: 0, jump: true, up: false, down: false };

/** A jump pressed in the first step only, then `then`. */
export const jumpThen =
  (then: Input = STILL, dir: -1 | 0 | 1 = 0) =>
  (t: number): Input =>
    t === 0 ? { ...then, dir, jump: true } : then;

/** How high a part is over a floor. */
export const over = (part: { readonly y: number }, floor = 200): number => floor - part.y;
