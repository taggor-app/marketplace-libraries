/**
 * The visitor's hand: what the pointer finds, picks up, drags and throws. A cat hangs limp from
 * wherever it was grabbed and swings; a toy follows the pointer. Let go, either flies off with
 * the pointer's speed, the cat landing on its feet (and sulking, when it was thrown hard). A quick click on a cat that hardly moves
 * pets it. Picking up a toy that would fade away keeps it on the page a while longer.
 */
import { letGo, movePointer, newTrail, pickUp, throwVelocity, type Trail } from "../body/grab";
import { say, type Cat } from "../cat/cat";
import { pet } from "../cat/mind";
import { centerX, centerY, contains } from "../core/math";
import { launch, type Toy } from "../toys/toy";
import type { World } from "../world/world";

/** What is under the pointer. */
export type Target = { readonly cat: Cat } | { readonly toy: Toy };

/** A click shorter than this, moving less than that, pets rather than drags. */
const PET_SECONDS = 0.25;
const PET_DISTANCE = 6;
/** A cat let go faster than this was thrown, px/s: it takes it badly. */
const HARD_THROW = 750;

/** What the hand needs from the scene. */
export interface Reach {
  readonly cats: readonly Cat[];
  readonly toys: readonly Toy[];
  /** The page cats and toys are let go on. */
  readonly world: World;
}

interface Grip {
  readonly target: Target;
  readonly trail: Trail;
  /** The pointer's offset from a toy's center. */
  readonly ox: number;
  readonly oy: number;
  /** When and where the pointer went down, to tell a pet from a drag. */
  readonly at: number;
  readonly from: { readonly x: number; readonly y: number };
}

export class Hand {
  #grip: Grip | undefined;

  constructor(private readonly reach: Reach) {}

  /** Whether the pointer holds something now. */
  get holding(): boolean {
    return this.#grip !== undefined;
  }

  /** What it holds, if anything. */
  get target(): Target | undefined {
    return this.#grip?.target;
  }

  /**
   * What is under the pointer, topmost first: toys, then cats. `allow` leaves out what may not be
   * picked up (an untouchable component's); a cat on its way off the page is left out too.
   */
  hitTest(
    x: number,
    y: number,
    pad = 4,
    allow: (cast: string) => boolean = () => true,
  ): Target | undefined {
    const { toys, cats } = this.reach;
    for (let i = toys.length - 1; i >= 0; i--) {
      const toy = toys[i];
      if (toy !== undefined && allow(toy.cast) && contains(toy, x, y, pad)) return { toy };
    }
    for (let i = cats.length - 1; i >= 0; i--) {
      const cat = cats[i];
      if (cat === undefined || cat.leaving !== undefined) continue;
      if (allow(cat.cast) && contains(cat.box, x, y, pad)) return { cat };
    }
    return undefined;
  }

  /** The pointer goes down at (x, y): picks up what is there. True when it caught something. */
  grab(x: number, y: number, t: number, allow?: (cast: string) => boolean, pad = 4): boolean {
    const target = this.hitTest(x, y, pad, allow);
    if (target === undefined) return false;
    if ("cat" in target) {
      const { cat } = target;
      cat.hold = pickUp(cat.walker, x, y, t);
      cat.thrown = false;
      cat.mind.crouch = undefined;
      this.#grip = { target, trail: cat.hold, ox: 0, oy: 0, at: t, from: { x, y } };
      return true;
    }
    const { toy } = target;
    // A toy that would fade away stays a while longer.
    if (toy.kind.linger > 0) toy.life = Math.max(toy.life, toy.age + toy.kind.linger);
    toy.mode = "held";
    toy.vx = 0;
    toy.vy = 0;
    this.#grip = {
      target,
      trail: newTrail(x, y, t),
      ox: x - centerX(toy),
      oy: y - centerY(toy),
      at: t,
      from: { x, y },
    };
    return true;
  }

  /** The pointer moves to (x, y) at time `t`. */
  drag(x: number, y: number, t: number): void {
    const grip = this.#grip;
    if (grip === undefined) return;
    movePointer(grip.trail, x, y, t);
    if ("toy" in grip.target) {
      const { toy } = grip.target;
      const { vx } = throwVelocity(grip.trail);
      if (Math.abs(vx) > 30) toy.face = vx > 0 ? 1 : -1;
      toy.x = x - grip.ox - toy.width / 2;
      toy.y = y - grip.oy - toy.height / 2;
    }
  }

  /**
   * The pointer lets go at time `t`: what it held flies off with the pointer's speed over the last
   * moment (a pointer that stopped before letting go throws nothing).
   */
  release(t?: number): void {
    const grip = this.#grip;
    this.#grip = undefined;
    if (grip === undefined) return;
    if (t !== undefined) movePointer(grip.trail, grip.trail.px, grip.trail.py, t);
    if ("toy" in grip.target) {
      const { toy } = grip.target;
      const { vx, vy } = throwVelocity(grip.trail);
      launch(toy, this.reach.world, vx, vy);
      return;
    }
    const { cat } = grip.target;
    if (cat.hold !== undefined) {
      letGo(cat.hold, cat.walker, cat.body, this.reach.world);
      cat.thrown = Math.hypot(cat.walker.vx, cat.walker.vy) > HARD_THROW;
    }
    cat.hold = undefined;
    const moved = Math.hypot(grip.trail.px - grip.from.x, grip.trail.py - grip.from.y);
    if (t !== undefined && t - grip.at < PET_SECONDS && moved < PET_DISTANCE) {
      pet(cat.mind, 3);
      say(cat, "heart");
    }
  }

  /** Lets go of what it holds when that left the page. */
  forget(present: (target: Target) => boolean): void {
    if (this.#grip !== undefined && !present(this.#grip.target)) this.#grip = undefined;
  }
}
