/**
 * The scene: every cat and toy on the page, stepped together in fixed steps. It owns no browser:
 * it is given the world, the view and the pointer, and the theater draws what it holds.
 *
 * One step: cats new on stage are put somewhere free; each cat thinks, plays with its toy, purrs
 * when stroked and moves, and drops back into view when it was out of sight a moment; toys fly,
 * bounce and roll (a toy lying still sleeps), and those whose time is up fade away; hearts, Zs
 * and puffs of dust drift off. Toys stay where they were left, in view or not.
 *
 * The sides of the window are walls to the cats (not to the toys): they stay on screen, and can
 * climb them. A component's cats can be sent off: each runs for the nearer side of the screen
 * and fades as it leaps out, and its toys fade away.
 */
import {
  buried,
  carry,
  moveTo,
  reachOf,
  rouse,
  takeOff,
  STILL,
  stepWalker,
  unstick,
} from "../body/body";
import { stepHold } from "../body/grab";
import { entryPoint, keepInSight, outOfSight } from "../body/keeper";
import { BUBBLE_SECONDS, stepWisp, type Wisp, type WispKind } from "../cat/bubbles";
import { dye, newCat, say, type Cat, type CatOptions } from "../cat/cat";
import type { Dye } from "../cat/coats";
import { beginCat, offend, pet, sendOff, thinkCat, type Pointer, type ToySight } from "../cat/mind";
import { carriageOf } from "../cat/pose";
import { centerX, centerY, contains, type Box } from "../core/math";
import { between, type Random } from "../core/random";
import type { Rect } from "../core/shapes";
import { TOYS } from "../toys/kinds";
import {
  asleep,
  doze,
  newToy,
  stepToy,
  unstickToy,
  wake,
  type Toy,
  type ToyKind,
} from "../toys/toy";
import { EMPTY, Fenced, type World } from "../world/world";
import { Hand, type Reach, type Target } from "./hand";

export type { Target } from "./hand";

/** The physics runs in fixed steps, whatever the frame rate. */
export const STEP = 1 / 120;
/** The longest frame the scene catches up on; anything longer (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** Toys a cat pulled out that may lie around at once; the oldest goes first. */
const MOST_TOYS_PER_CAT = 3;
/** Seconds a toy a cat played with lies around once the cat is done with it. */
export const TOY_LEFT_FOR = 20;
/** How near a toy must be for a cat to notice it, px. */
const TOY_NOTICED = 280;
/** Seconds of stroking before a cat purrs; the pointer strokes while it moved this recently. */
const STROKE_TO_PURR = 0.12;
const STROKING = 0.2;
/** Seconds a cat's trunk may be inside something solid before it is pulled out. */
const STUCK_FOR = 0.3;
/** A landing this fast raises dust, px/s at size 1; the most wisps on stage at once. */
const DUSTY = 330;
const MOST_WISPS = 80;
/**
 * Seconds a cat told to leave has to reach the side of the screen before it leaps from where it
 * is, and the speed under which it is held up, px/s.
 */
const LEAVE_WITHIN = 3;
const HELD_UP = 25;
/** Its leap off the screen: how long it lasts (and it fades), how fast out and up, px/s at size 1. */
export const EXIT_SECONDS = 0.45;
const EXIT_RUN = 330;
const EXIT_HOP = 300;
/** Seconds on the page before a cat first thinks of climbing: somewhere between these. */
const FIRST_CLIMB = [12, 60] as const;
/** Seconds a cat takes to fade in when it arrives, and a toy to fade out when its cat is sent off. */
const ARRIVE_SECONDS = 0.3;
const TOY_FADES = 0.6;

export class Scene implements Reach {
  readonly cats: Cat[] = [];
  readonly toys: Toy[] = [];
  /** Hearts, Zs and dust drifting off the cats. */
  readonly wisps: Wisp[] = [];
  readonly hand: Hand = new Hand(this);
  /** Late at night by the visitor's clock: cats sleep more. */
  night = false;
  /** Seconds of simulated time. */
  time = 0;
  #calm = false;
  #rest = 0;
  #next = 1;
  #world: World = EMPTY;
  /** The page between the sides of the window: the world the cats live in. */
  readonly #room = new Fenced();
  #view: Rect = { x: 0, y: 0, width: 0, height: 0 };
  #pointer: Pointer | undefined;
  /** How fast the page scrolls under the cats, px/s. */
  #scroll = 0;
  readonly #byKey = new Map<string, Toy>();
  readonly #gone = new Set<Toy>();
  /** Cats and toys added since the last step: put somewhere free before they first move. */
  readonly #fresh: (Cat | Toy)[] = [];

  constructor(readonly random: Random) {}

  // ——— The cast ———

  addCat(options: CatOptions): Cat {
    const cat = newCat(this.#key(), options);
    // New on the page, it does not go climbing at once, nor every cat at the same moment.
    cat.mind.weary = between(this.random, ...FIRST_CLIMB);
    this.cats.push(cat);
    this.#fresh.push(cat);
    if (this.calm) beginCat(cat.mind, "loaf", Infinity);
    return cat;
  }

  addToy(kind: ToyKind, x: number, y: number, options: { readonly cast: string }): Toy {
    const toy = newToy(this.#key(), kind, options.cast, x, y);
    this.#add(toy);
    this.#fresh.push(toy);
    return toy;
  }

  #add(toy: Toy) {
    this.toys.push(toy);
    this.#byKey.set(toy.key, toy);
  }

  #key(): string {
    return `wc-${this.#next++}`;
  }

  /** The toy with that key, if it is still on stage. */
  toy(key: string | undefined): Toy | undefined {
    return key === undefined ? undefined : this.#byKey.get(key);
  }

  /** Whether a cat or toy of that key is on stage. */
  has(key: string): boolean {
    return this.#byKey.has(key) || this.cats.some((cat) => cat.key === key);
  }

  /** Whether what the pointer hovers or holds is still on stage. */
  alive(target: Target): boolean {
    return "toy" in target
      ? this.#byKey.get(target.toy.key) === target.toy
      : this.cats.includes(target.cat);
  }

  /** Whether anything of one component is on stage. */
  staged(cast: string): boolean {
    return this.cats.some((cat) => cat.cast === cast) || this.toys.some((toy) => toy.cast === cast);
  }

  /**
   * Sends everything of one component off the page, gracefully: each of its cats runs for the
   * nearer side of the screen and fades as it leaps out (under reduced motion it fades where it
   * is), and its toys fade away. What the pointer holds of it is let go first.
   */
  dismiss(cast: string): void {
    const held = this.hand.target;
    if (held !== undefined && this.castOf(held) === cast) this.hand.release();
    const middle = this.#view.x + this.#view.width / 2;
    for (const cat of this.cats) {
      if (cat.cast !== cast || cat.leaving !== undefined) continue;
      cat.leaving = 0;
      cat.bubble = undefined;
      rouse(cat.walker);
      sendOff(cat.mind, centerX(cat.box) < middle ? -1 : 1);
    }
    for (const toy of this.toys) {
      if (toy.cast === cast) toy.life = Math.min(toy.life, toy.age + TOY_FADES);
    }
  }

  /**
   * Calls back the cats of one component that were sent off and are still on their way out: they
   * stay after all. False when none is left to call back (each is gone, or in its last leap).
   */
  recall(cast: string): boolean {
    let stays = false;
    for (const cat of this.cats) {
      if (cat.cast !== cast || cat.leaving === undefined || cat.exit !== undefined) continue;
      cat.leaving = undefined;
      if (this.calm) beginCat(cat.mind, "loaf", Infinity);
      else beginCat(cat.mind, "sit", between(this.random, 1, 2.5));
      stays = true;
    }
    return stays;
  }

  /** Gives the cats of one component their coats in the page's colors. */
  dye(cast: string, colors: Dye): void {
    for (const cat of this.cats) if (cat.cast === cast) dye(cat, colors);
  }

  /** Takes everything of one component off the page. */
  removeCast(cast: string): void {
    for (let i = this.cats.length - 1; i >= 0; i--) {
      if (this.cats[i]?.cast === cast) this.cats.splice(i, 1);
    }
    for (const toy of this.toys) if (toy.cast === cast) this.remove(toy);
    this.#sweep();
    this.hand.forget((target) => this.alive(target));
  }

  get empty(): boolean {
    return this.cats.length === 0 && this.toys.length === 0;
  }

  /**
   * Reduced motion: nothing moves on its own, only what the visitor moves (and what falls).
   * Turned on, every cat lies down where it is.
   */
  get calm(): boolean {
    return this.#calm;
  }

  set calm(on: boolean) {
    for (const cat of this.cats) {
      if (cat.leaving !== undefined) continue;
      if (on && !this.#calm) beginCat(cat.mind, "loaf", Infinity);
      if (!on && this.#calm) cat.mind.left = 0;
    }
    this.#calm = on;
  }

  // ——— Time ———

  /** Runs the scene `dt` seconds forward, in fixed steps. */
  advance(dt: number, world: World, view: Rect, pointer?: Pointer): void {
    this.#world = world;
    const moved = Math.hypot(view.x - this.#view.x, view.y - this.#view.y);
    this.#scroll = dt > 0 && this.#view.width > 0 ? moved / dt : 0;
    this.#view = view;
    this.#fence(world, view);
    this.#pointer = pointer;
    this.#rest += Math.min(dt, MAX_FRAME);
    while (this.#rest >= STEP) {
      this.#tick(STEP);
      this.#rest -= STEP;
    }
  }

  /**
   * The sides of the window, as walls around the page for the cats. When they move (a sideways
   * scroll, a new width) every resting cat wakes: one of them may be where it stands.
   */
  #fence(world: World, view: Rect) {
    const room = this.#room;
    // A window with no width yet (not laid out) fences nothing in.
    const left = view.width > 0 ? view.x : -Infinity;
    const right = view.width > 0 ? view.x + view.width : Infinity;
    if (room.left !== left || room.right !== right) for (const cat of this.cats) rouse(cat.walker);
    room.inside = world;
    room.left = left;
    room.right = right;
  }

  #tick(dt: number): void {
    for (const body of this.#fresh.splice(0)) this.#place(body);
    for (const cat of this.cats) this.#stepCat(cat, dt);
    this.#seeOff();
    for (const toy of this.toys) this.#stepToy(toy, dt);
    this.#sweep();
    let kept = 0;
    for (const wisp of this.wisps) if (stepWisp(wisp, dt)) this.wisps[kept++] = wisp;
    this.wisps.length = kept;
    this.time += dt;
  }

  /** The page the cats walk on and the toys fall on. */
  get world(): World {
    return this.#world;
  }

  /** A cat or toy new on stage starts somewhere free, or drops in from the top of the view. */
  #place(body: Cat | Toy) {
    if ("walker" in body) {
      if (!this.cats.includes(body)) return;
      if (body.arrives) this.#rescue(body);
      if (!unstick(this.#room, body.body, body.walker)) this.#rescue(body);
      this.#box(body);
      return;
    }
    if (this.#byKey.get(body.key) !== body || unstickToy(this.#world, body)) return;
    const entry = entryPoint(this.#world, body, this.#view, this.random);
    if (entry === undefined) return;
    body.x = entry.x;
    body.y = entry.y;
  }

  /** A buried cat drops back in from the top of the view (or waits until it can). */
  #rescue(cat: Cat) {
    const entry = entryPoint(this.#room, cat.body, this.#view, this.random);
    if (entry === undefined) return;
    moveTo(cat.walker, entry.x, entry.y);
    cat.stuck = 0;
  }

  // ——— Leaving ———

  /**
   * A cat on its way off the page reaches the end of its run: at the side of the screen, out of
   * sight, or out of time (somewhere it cannot get out of). Under reduced motion it does not run.
   */
  #atTheDoor(cat: Cat): boolean {
    if (cat.leaving === undefined) return false;
    if (this.calm || cat.leaving > LEAVE_WITHIN) return true;
    const view = this.#view;
    if (outOfSight(cat.walker, cat.body, view)) return true;
    const reach = cat.body.width * 0.4;
    return cat.mind.dir > 0
      ? cat.box.x + cat.box.width > view.x + view.width - reach
      : cat.box.x < view.x + reach;
  }

  /** Its last leap: up and out past the side of the screen, through anything, fading as it goes. */
  #leapOut(cat: Cat) {
    cat.exit = 0;
    if (this.calm) return;
    const pace = Math.sqrt(cat.scale);
    takeOff(cat.walker, cat.mind.dir * EXIT_RUN * pace, -EXIT_HOP * pace);
  }

  /** One step of that leap. True while it lasts. */
  #leaping(cat: Cat, dt: number): boolean {
    if (cat.exit === undefined) return false;
    cat.exit += dt;
    cat.alpha = Math.max(0, 1 - cat.exit / EXIT_SECONDS);
    carry(cat.walker, carriageOf(cat.walker, cat.mind), dt);
    // Nothing stops it now: the side of the screen is its way out.
    stepWalker(cat.walker, STILL, this.calm ? this.#room : EMPTY, cat.body, dt);
    this.#box(cat);
    return true;
  }

  /** Takes off stage the cats whose leap out is over. */
  #seeOff() {
    let kept = 0;
    for (const cat of this.cats) {
      if (cat.exit === undefined || cat.exit < EXIT_SECONDS) this.cats[kept++] = cat;
    }
    if (kept === this.cats.length) return;
    this.cats.length = kept;
    this.hand.forget((target) => this.alive(target));
  }

  /** Where the pointer can touch it: the box around its body as it is now. */
  #box(cat: Cat) {
    const reach = reachOf(cat.walker);
    cat.box.x = reach.x;
    cat.box.y = reach.y;
    cat.box.width = reach.width;
    cat.box.height = reach.height;
  }

  /** A wisp drifting off a cat: a heart, a Z, a puff of dust. */
  #wisp(kind: WispKind, x: number, y: number, vx: number, vy: number, size: number, life: number) {
    if (this.wisps.length >= MOST_WISPS) return;
    this.wisps.push({ kind, x, y, vx, vy, age: 0, life, size, phase: this.random() * 6 });
  }

  // ——— Cats ———

  #stepCat(cat: Cat, dt: number): void {
    const { walker, mind } = cat;
    const world = this.#room;
    if (this.#leaping(cat, dt)) return;
    cat.alpha = Math.min(1, cat.alpha + dt / ARRIVE_SECONDS);
    // Held up on its way out (a wall of letters, a pit), its time to get there runs out sooner.
    if (cat.leaving !== undefined) cat.leaving += Math.abs(walker.vx) < HELD_UP ? dt * 4 : dt;
    if (cat.bubble !== undefined) {
      cat.bubble.age += dt;
      if (cat.bubble.age >= BUBBLE_SECONDS) cat.bubble = undefined;
    }
    if (cat.hold !== undefined) {
      // In the hand: it hangs from the pointer, and its body does the swinging.
      stepHold(cat.hold, walker, dt);
      carry(walker, carriageOf(walker, mind), dt);
      stepWalker(walker, STILL, world, cat.body, dt);
      this.#box(cat);
      return;
    }
    // Buried (the page changed around it): out it comes.
    cat.stuck = buried(world, walker) ? cat.stuck + dt : 0;
    if (cat.stuck > STUCK_FOR) {
      if (!unstick(world, cat.body, walker) || buried(world, walker)) this.#rescue(cat);
      cat.stuck = 0;
    }
    this.#stroke(cat, dt);
    const toy = this.#toyFor(cat);
    let input = STILL;
    if (this.calm) {
      // Only the visitor's petting wears off: then it lies down again.
      if (mind.activity === "purr" && cat.leaving === undefined) {
        mind.left -= dt;
        if (mind.left <= 0) beginCat(mind, "loaf", Infinity);
      }
    } else {
      input = thinkCat(
        mind,
        {
          walker,
          body: cat.body,
          world,
          view: this.#view,
          random: this.random,
          temper: cat.temper,
          scroll: this.#scroll,
          night: this.night,
          pointer: this.#pointer,
          toy: toy === undefined ? undefined : sight(toy),
        },
        dt,
      );
      this.#playWith(cat, toy);
    }
    this.#feel(cat, dt);
    carry(walker, carriageOf(walker, mind), dt, mind.crouch === undefined ? 9 : 16);
    stepWalker(walker, input, world, mind.hurry ? cat.dash : cat.body, dt);
    this.#box(cat);
    this.#land(cat);
    if (this.#atTheDoor(cat)) {
      this.#leapOut(cat);
      return;
    }
    if (this.calm || cat.leaving !== undefined) return;
    if (keepInSight(cat.keeper, walker, cat.body, world, this.#view, this.random, dt)) {
      this.#box(cat);
    }
  }

  /** What shows of how it feels: the bubble it asked for, hearts while it purrs, Zs in its sleep. */
  #feel(cat: Cat, dt: number) {
    const { mind, walker } = cat;
    const { head } = walker.rig;
    if (mind.say === "sleep") mind.say = undefined;
    if (mind.say !== undefined) {
      // On its way off the page it has nothing more to say.
      if (cat.leaving === undefined) say(cat, mind.say);
      mind.say = undefined;
    }
    cat.wisp -= dt;
    if (cat.wisp > 0 || walker.mode !== "ground") return;
    const s = cat.scale;
    if (mind.activity === "purr") {
      cat.wisp = between(this.random, 0.45, 0.9);
      this.#wisp(
        "heart",
        head.x + between(this.random, -5, 5) * s,
        head.y - head.radius - 3 * s,
        between(this.random, -8, 8),
        -between(this.random, 24, 38),
        between(this.random, 2.4, 3.4) * s,
        1.3,
      );
    } else if (mind.activity === "sleep" && !this.calm) {
      cat.wisp = between(this.random, 1.3, 2.2);
      this.#wisp("zed", head.x + 3 * s, head.y - head.radius - 2 * s, 7, -15, 2.4 * s, 2.2);
    }
  }

  /** It just landed: dust where it came down hard, and a sulk when it was thrown there. */
  #land(cat: Cat) {
    const { walker } = cat;
    const speed = walker.landed;
    if (speed <= 0) return;
    walker.landed = 0;
    const s = cat.scale;
    if (speed > DUSTY * Math.sqrt(s)) {
      const feet = Math.max(walker.hipGround ?? -Infinity, walker.chestGround ?? -Infinity);
      const y = Number.isFinite(feet) ? feet : cat.box.y + cat.box.height;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          this.#wisp(
            "puff",
            centerX(cat.box) + side * between(this.random, 4, 10) * s,
            y - 1.5 * s,
            side * between(this.random, 30, 80),
            -between(this.random, 6, 26),
            between(this.random, 2, 3.2) * s,
            between(this.random, 0.35, 0.55),
          );
        }
      }
    }
    if (cat.thrown) {
      cat.thrown = false;
      if (!this.calm && cat.leaving === undefined) offend(cat.mind);
    }
  }

  /** The pointer moving over a cat strokes it: after a moment it purrs, with a heart now and then. */
  #stroke(cat: Cat, dt: number) {
    const pointer = this.#pointer;
    const over =
      pointer !== undefined &&
      cat.leaving === undefined &&
      !this.hand.holding &&
      pointer.still < STROKING &&
      cat.walker.mode === "ground" &&
      contains(cat.box, pointer.x, pointer.y, 4);
    cat.stroked = over ? cat.stroked + dt : Math.max(0, cat.stroked - dt * 2);
    if (!over || cat.stroked < STROKE_TO_PURR) return;
    pet(cat.mind, 1.6);
  }

  /** The toy a cat plays with, or the nearest one lying or flying around within its notice. */
  #toyFor(cat: Cat): Toy | undefined {
    const own = this.toy(cat.toy);
    if (own !== undefined) return own;
    cat.toy = undefined;
    const center = centerX(cat.box);
    const middle = centerY(cat.box);
    let best: Toy | undefined;
    let bestGap = TOY_NOTICED;
    for (const toy of this.toys) {
      if (this.#gone.has(toy)) continue;
      const gap = Math.abs(centerX(toy) - center);
      if (gap < bestGap && Math.abs(centerY(toy) - middle) < TOY_NOTICED / 2) {
        best = toy;
        bestGap = gap;
      }
    }
    return best;
  }

  /**
   * What a cat at play asks of its toy: a new one pulled out, a swat that sends it flying. Done
   * playing, it leaves the toy lying; a toy it pulled out fades away after a while.
   */
  #playWith(cat: Cat, near: Toy | undefined) {
    const { mind, walker } = cat;
    if (mind.wantsToy) {
      mind.wantsToy = false;
      near = this.#pullOut(cat);
    }
    if (mind.activity !== "play") {
      const toy = this.toy(cat.toy);
      if (toy !== undefined && toy.owner === cat.key) {
        toy.life = Math.min(toy.life, toy.age + TOY_LEFT_FOR);
      }
      cat.toy = undefined;
      return;
    }
    if (near === undefined) return;
    if (cat.toy !== near.key) {
      cat.toy = near.key;
      // Its own toy, played with again, stays while it plays.
      if (near.owner === cat.key) near.life = Infinity;
    }
    // A swat sends flying only what the paw can touch.
    if (!mind.swat || near.mode !== "free" || !touching(cat, near)) return;
    wake(near);
    near.vx = walker.face * between(this.random, 140, 300);
    near.vy = -between(this.random, 60, 260);
    near.turn = walker.face * between(this.random, 6, 14);
  }

  /** A toy appears from behind the cat, tossed up in front of it. */
  #pullOut(cat: Cat): Toy {
    const { walker, body } = cat;
    const kind = TOYS[Math.floor(this.random() * TOYS.length)] ?? TOYS[0];
    const x = centerX(cat.box) + walker.face * body.width * 0.3 - kind.width / 2;
    const toy = newToy(this.#key(), kind, cat.cast, x, walker.y, { owner: cat.key });
    toy.vx = walker.face * between(this.random, 40, 90);
    toy.vy = -between(this.random, 160, 240);
    toy.face = walker.face;
    this.#add(toy);
    this.#cap(cat.key);
    return toy;
  }

  /** A cat's toys beyond the most it keeps around: the oldest go first. */
  #cap(owner: string) {
    const mine = this.toys.filter((toy) => toy.owner === owner && !this.#gone.has(toy));
    for (const toy of mine.slice(0, Math.max(0, mine.length - MOST_TOYS_PER_CAT))) {
      this.remove(toy);
    }
  }

  // ——— Toys ———

  #stepToy(toy: Toy, dt: number): void {
    if (this.#gone.has(toy)) return;
    toy.age += dt;
    if (toy.age >= toy.life) {
      this.remove(toy);
      return;
    }
    if (toy.mode !== "free") return;
    const world = this.#world;
    if (!asleep(toy)) stepToy(toy, world, dt);
    doze(toy, world, dt);
    // A toy that floated off over the top of the page is gone.
    if (toy.y + toy.height < -this.#view.height) this.remove(toy);
  }

  /** Marks a toy to go at the end of the step. */
  remove(toy: Toy): void {
    this.#gone.add(toy);
  }

  #sweep(): void {
    if (this.#gone.size === 0) return;
    let kept = 0;
    for (const toy of this.toys) {
      if (this.#gone.has(toy)) this.#byKey.delete(toy.key);
      else this.toys[kept++] = toy;
    }
    this.toys.length = kept;
    this.hand.forget((target) => this.alive(target));
    this.#gone.clear();
  }

  // ——— The pointer (the hand does the work) ———

  hitTest(
    x: number,
    y: number,
    pad?: number,
    allow?: (cast: string) => boolean,
  ): Target | undefined {
    return this.hand.hitTest(x, y, pad, allow);
  }

  grab(x: number, y: number, t: number, allow?: (cast: string) => boolean, pad?: number): boolean {
    return this.hand.grab(x, y, t, allow, pad);
  }

  drag(x: number, y: number, t: number): void {
    this.hand.drag(x, y, t);
  }

  release(t?: number): void {
    this.hand.release(t);
  }

  get holding(): boolean {
    return this.hand.holding;
  }

  /** Where a cat or toy is. */
  boxOf(target: Target): Box {
    return "toy" in target ? target.toy : target.cat.box;
  }

  /** The component a cat or toy belongs to. */
  castOf(target: Target): string {
    return "toy" in target ? target.toy.cast : target.cat.cast;
  }

  /** Whether a point is over a cat or toy, with some slack. */
  under(target: Target, x: number, y: number, pad: number): boolean {
    return contains(this.boxOf(target), x, y, pad);
  }

  /** Puts every cat and toy back out of anything solid (after the page changed under it). */
  settle(world: World): void {
    this.#world = world;
    this.#room.inside = world;
    // Whatever rested on the old page wakes and finds its footing on the new one.
    for (const cat of this.cats) rouse(cat.walker);
    for (const toy of this.toys) {
      if (toy.mode !== "free") continue;
      wake(toy);
      unstickToy(world, toy);
    }
  }
}

/** Whether a toy is within a paw's reach of a cat. */
const touching = (cat: Cat, toy: Toy): boolean => {
  const reach = 10 * cat.scale;
  return (
    toy.x < cat.box.x + cat.box.width + reach &&
    toy.x + toy.width > cat.box.x - reach &&
    toy.y < cat.box.y + cat.box.height + reach &&
    toy.y + toy.height > cat.box.y - reach
  );
};

/** A toy as a cat sees it. */
const sight = (toy: Toy): ToySight => ({
  x: toy.x,
  y: toy.y,
  width: toy.width,
  height: toy.height,
  vx: toy.vx,
  vy: toy.vy,
  held: toy.mode !== "free",
});
