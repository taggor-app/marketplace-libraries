/**
 * What a cat has in mind. A cat is a calm thing: it strolls a little, sits, washes, kneads a spot
 * and lies down on it in a loaf, and sleeps a lot (more late at night). It is also a cat: it
 * watches the pointer go by and hunts it when it wiggles, comes over to ask for a pet, pulls out
 * a toy and plays with it (it runs after it, crouches, wiggles and pounces, and bats it about),
 * and now and then tears about for no reason at all.
 *
 * It climbs, too, now and then. A wall it comes up against or sees a short run away (the side of
 * a tall box, the edge of the window) it may take to: it runs at it, jumps, clings, goes up in
 * short spells with rests to look about, and comes off it one of four ways: over the top, by a
 * kick across to a ledge, sliding back down, or letting go. Falling past the edge of a ledge, it
 * often catches it with its front paws, dangles a moment, and pulls itself up or lets go. And a
 * deep drop it has peered over it sometimes takes backwards: it turns round, lets its hind end
 * down over the edge, hangs from it by its front paws, and drops.
 *
 * Things happen to it, too. One end of it slips into a gap (the bowl of a big letter): it is
 * startled, then scrambles back out, or lets itself down into it. The page jumps under it: it
 * freezes, fur on end (and loses its grip on a wall). It is thrown: it sulks a moment and washes
 * as if nothing had happened. Told to leave, it runs for the nearest side of the screen.
 *
 * Petting is the visitor's: a click on the cat, or the pointer stroking it, makes it purr. A toy
 * flying past catches its eye, even in the middle of something else (but not in its sleep).
 *
 * Each step `thinkCat` turns the cat's state and situation into an input for its body. It may
 * also ask the scene for things: a toy to play with, a swat at the toy, a bubble over its head.
 */
import { STILL, type Direction, type Input, type Physique, type Walker } from "../body/body";
import { groundBelow } from "../body/contact";
import {
  groundAhead,
  highUp,
  ledgeAcross,
  nearestEdge,
  perchAhead,
  riseAhead,
  wallAhead,
  wallWithin,
  type Perch,
} from "../body/terrain";
import { centerX, type Box } from "../core/math";
import { between, chance, type Random } from "../core/random";
import type { Rect } from "../core/shapes";
import type { World } from "../world/world";
import type { Bubble } from "./bubbles";

export const CAT_ACTIVITIES = [
  "stroll",
  "sit",
  "watch",
  "groom",
  "knead",
  "loaf",
  "sleep",
  "stretch",
  "beg",
  "purr",
  "play",
  "hunt",
  "zoom",
  "leap",
  "climb",
  "sulk",
  "leave",
] as const;
export type CatActivity = (typeof CAT_ACTIVITIES)[number];

const MOVING: ReadonlySet<CatActivity> = new Set([
  "stroll",
  "beg",
  "play",
  "hunt",
  "zoom",
  "leap",
  "climb",
  "leave",
]);
export const catMoves = (activity: CatActivity): boolean => MOVING.has(activity);

/** A cat's nature: what it would rather do with its day. */
export const TEMPERS = ["calm", "curious", "playful"] as const;
export type Temper = (typeof TEMPERS)[number];

export const temperOf = (name: string | undefined): Temper =>
  TEMPERS.find((temper) => temper === name) ?? "curious";

/** How much each nature likes each thing a cat picks to do next. */
export const LIKES: Record<
  Temper,
  Record<"stroll" | "sit" | "groom" | "loaf" | "sleep" | "beg" | "watch" | "play" | "zoom", number>
> = {
  calm: {
    stroll: 0.15,
    sit: 0.22,
    groom: 0.13,
    loaf: 0.2,
    sleep: 0.2,
    beg: 0.08,
    watch: 0.08,
    play: 0.04,
    zoom: 0.005,
  },
  curious: {
    stroll: 0.24,
    sit: 0.16,
    groom: 0.1,
    loaf: 0.14,
    sleep: 0.12,
    beg: 0.1,
    watch: 0.14,
    play: 0.08,
    zoom: 0.02,
  },
  playful: {
    stroll: 0.24,
    sit: 0.1,
    groom: 0.08,
    loaf: 0.09,
    sleep: 0.08,
    beg: 0.12,
    watch: 0.1,
    play: 0.18,
    zoom: 0.06,
  },
};
/** How readily each nature goes after a wiggling pointer, per second. */
const PROWL: Record<Temper, number> = { calm: 0.25, curious: 0.9, playful: 1.8 };
/** How likely each nature is to take to a wall it finds, when it has not climbed for a while. */
export const CLIMBS: Record<Temper, number> = { calm: 0.2, curious: 0.4, playful: 0.55 };

export interface CatMind {
  activity: CatActivity;
  /** Seconds left in the current activity. */
  left: number;
  dir: Direction;
  /** Seconds before it changes its mind about which way to stroll. */
  timer: number;
  /** Seconds before it jumps or swats again. */
  cooldown: number;
  /** Seconds spent hanging from the current ledge, and seconds it dangles before it does something. */
  hanging: number;
  dangle: number;
  /** Hanging from a ledge it caught as it fell, it lets go rather than pull itself up. */
  letsGo: boolean;
  /** Falling, it tries to catch the edge of a ledge; undefined before it has made up its mind. */
  catches: boolean | undefined;
  /** The side the wall it means to climb is on. */
  wall: Direction;
  /** Seconds it has clung to the wall it is on, and seconds it means to this time. */
  clung: number;
  grip: number;
  /** Seconds left of a rest on the wall, between spells of climbing. */
  rest: number;
  /** How it comes off the wall, once it has had enough. */
  wayDown: "slide" | "drop" | undefined;
  /** Seconds before it thinks of climbing again. */
  weary: number;
  /**
   * Letting itself down a drop backwards: turning its back to it, backing over the edge, then
   * hanging from the edge and dropping. Undefined when it is not.
   */
  descent: "turn" | "back" | "drop" | undefined;
  /** Where it looks: ahead (1) or behind (-1), and up (-1) or down (1). */
  glanceX: number;
  glanceY: number;
  /** Seconds left crouching, rump wiggling, before it pounces; undefined when not crouching. */
  crouch: number | undefined;
  /** It swats its toy this step: the scene sends the toy flying. */
  swat: boolean;
  /** Seconds since its paw last struck, for the swat in its pose. */
  swatAge: number;
  /** It wants a toy to play with: the scene pulls one out for it. */
  wantsToy: boolean;
  /** Running after its toy: it uses its quick legs. */
  hurry: boolean;
  /** Seconds before a toy going by catches its eye again, after it played. */
  bored: number;
  /** Where it leaps to, when it leaps. */
  perch: Perch | undefined;
  /** It made up its mind to hop down the drop ahead: it does not think twice until it lands. */
  hopping: boolean;
  /** A bubble to show, taken by the scene. */
  say: Bubble | undefined;
  /** Seconds left frozen, fur on end. */
  startled: number;
  /** Seconds before it can be startled again. */
  jumpy: number;
  /** Seconds left of a yawn. */
  yawn: number;
  /** Seconds one end of it has hung in a gap, and what it made up its mind to do about it. */
  hung: number;
  wayOut: "up" | "in" | undefined;
  /** Seconds it has been awake: it does not nap again the moment it is up. */
  awake: number;
  /** Seconds left peering over an edge before it goes on down; undefined before it has looked. */
  peer: number | undefined;
}

/** Seconds on the page before a cat first thinks of climbing. */
const FRESH = 8;

export const newCatMind = (): CatMind => ({
  activity: "sit",
  left: 1,
  dir: 0,
  timer: 0,
  cooldown: 0,
  hanging: 0,
  dangle: 0,
  letsGo: false,
  catches: undefined,
  wall: 0,
  clung: 0,
  grip: 0,
  rest: 0,
  wayDown: undefined,
  weary: FRESH,
  descent: undefined,
  glanceX: 0,
  glanceY: 0,
  crouch: undefined,
  swat: false,
  swatAge: Infinity,
  wantsToy: false,
  hurry: false,
  bored: 0,
  perch: undefined,
  hopping: false,
  say: undefined,
  startled: 0,
  jumpy: 0,
  yawn: 0,
  hung: 0,
  wayOut: undefined,
  awake: 0,
  peer: undefined,
});

/** The visitor's pointer, page pixels. */
export interface Pointer {
  readonly x: number;
  readonly y: number;
  /** Seconds since it last moved. */
  readonly still: number;
  /** How fast it moves, px/s. */
  readonly vx?: number;
  readonly vy?: number;
}

/** A toy as a cat sees it. */
export interface ToySight extends Box {
  readonly vx: number;
  readonly vy: number;
  /** In the visitor's hand: the cat watches it. */
  readonly held: boolean;
}

export interface CatSituation {
  readonly walker: Walker;
  readonly body: Physique;
  readonly world: World;
  readonly view: Rect;
  readonly random: Random;
  /** Its nature. */
  readonly temper?: Temper;
  /** How fast the page is scrolling under it, px/s. */
  readonly scroll?: number;
  /** Late at night: it sleeps more. */
  readonly night?: boolean;
  readonly pointer?: Pointer | undefined;
  /** The toy it plays with, or a toy nearby that may catch its eye. */
  readonly toy?: ToySight | undefined;
}

/** Seconds after playing before a toy going by catches its eye again. */
const BORED_FOR = 8;
/** Speed at which a toy going by catches its eye, px/s, and how near it must be, px. */
const EYE_CATCHING = 150;
const EYE_REACH = 260;
/** How near its toy it must be to swat it, and how far a pounce may start from, px. */
const SWAT_REACH = 24;
const POUNCE_FROM = [50, 120] as const;
/** Seconds it goes on watching a toy it cannot reach before it gives up on it. */
const OUT_OF_REACH = 1.6;
/** How near a wiggling pointer must be to be hunted, px, and how fast it must move, px/s. */
const PREY_REACH = 240;
const PREY_SPEED = [140, 1500] as const;
/** How near the pointer must be for it to look at it, px. */
const LOOK_REACH = 320;
/** A scroll this fast startles it, px/s. */
const STARTLING_SCROLL = 2600;
/** Seconds one end hangs in a gap before it does something about it; before it jumps for it. */
const HUNG_FOR = 0.35;
const HUNG_TOO_LONG = 2.4;
/** Seconds it lies where it fell, off its feet, before it hops up. */
const FALLEN_FOR = 0.5;
/** Seconds awake before it thinks of sleep at all, and before it is as sleepy as it gets. */
const WIDE_AWAKE = 50;
const DROWSY_AFTER = 150;
/** How far from the pointer it sits down to ask for petting, px. */
const BEG_NEAR = 16;
/** Seconds it keeps to the way down it picked, high on the screen. */
const EDGE_HOLDS = 1.5;
/** Furthest drop it takes without a thought while strolling, px. */
const SAFE_DROP = 160;
/** Chance it hops down a deeper drop that still lands in view, rather than turn back. */
const HOP_DOWN = 0.45;
/** Chance a walk is an outing: it first looks for somewhere higher, either way, to leap up to. */
const OUTING = 0.5;
/** Chance, each time it picks a way to stroll, that it looks for somewhere higher to leap to. */
const EXPLORE = 0.4;
/** How high and how far it leaps, px at size 1; from how near it takes off. */
const LEAP_RISE = 140;
const LEAP_REACH = 150;
const TAKE_OFF = 56;
/** How far it looks for a wall to climb, px at size 1; how much of its jump it jumps at one with. */
const WALL_REACH = 220;
const WALL_JUMP = 0.55;
/** The widest gap it leaps to get onto a wall, px at size 1. */
const WALL_LEAP = 70;
/** Seconds it means to stay on a wall; seconds a spell of climbing and a rest between two last. */
const GRIP = [2.6, 5.5] as const;
const CLIMB_SPELL = [0.9, 2] as const;
const WALL_REST = [0.5, 1.3] as const;
/** How near the top of the screen its head may come on a wall, px. */
const WALL_TOP = 28;
/**
 * A ledge to kick off a wall for: how far, how high over its feet and how far under them, px at
 * size 1. Not far under: the ground it came from is no ledge.
 */
const KICK_REACH = 140;
const KICK_RISE = 70;
const KICK_DROP = 36;
/** Chance it kicks across to a ledge it sees from the wall, each time it looks. */
const KICKS = 0.55;
/** Seconds before it climbs again, once it has. */
const WEARY = [40, 90] as const;
/** The side of something this tall (px at size 1) is worth climbing rather than jumping onto. */
const CLIMB_FROM = 70;
/** Chance it tries to catch the edge of a ledge it falls past, and for how long it tries. */
const CATCHES = 0.65;
const CATCH_WITHIN = 0.7;
/** Seconds it dangles from an edge it caught, and the chance it then lets go. */
const DANGLES = [0.45, 1.1] as const;
const LETS_GO = 0.3;
/** Something this high in its way (px at size 1) it may scramble up rather than clear in a jump. */
const SCRAMBLE_FROM = 34;
const SCRAMBLES = 0.3;
/**
 * A drop deeper than this many of its own heights it may take backwards, hanging from the edge
 * first; the chance it does, and the longest it takes over it, seconds.
 */
const LOWERS_FROM = 2.2;
const LOWERS = 0.4;
const LOWERING_FOR = 4;
/** Seconds in the air, backing over an edge, after which it is over it. */
const OVER_THE_EDGE = 0.05;
/** A landing this hard (of 1) takes it a moment to gather itself from. */
const HARD_LANDING = 0.5;

export const beginCat = (mind: CatMind, activity: CatActivity, seconds: number, say?: Bubble) => {
  if (mind.activity === "play" && activity !== "play") mind.bored = BORED_FOR;
  mind.activity = activity;
  mind.left = seconds;
  mind.crouch = undefined;
  mind.hurry =
    activity === "play" ||
    activity === "hunt" ||
    activity === "zoom" ||
    activity === "leap" ||
    activity === "climb" ||
    activity === "leave";
  if (activity !== "leap") mind.perch = undefined;
  mind.descent = undefined;
  if (!catMoves(activity)) mind.dir = 0;
  if (say !== undefined) mind.say = say;
};

/**
 * Petted (clicked, or the pointer stroking it): it purrs a while. Each stroke keeps it purring; a
 * new spell of purring starts with a heart.
 */
export const pet = (mind: CatMind, seconds = 2.5): void => {
  if (mind.activity === "purr") {
    mind.left = Math.max(mind.left, seconds);
    return;
  }
  beginCat(mind, "purr", seconds, "heart");
};

/** Thrown about: it sulks a moment, then washes as if nothing had happened. */
export const offend = (mind: CatMind): void => {
  beginCat(mind, "sulk", 2.6, "cross");
};

/** Told to leave the page: it runs for that side of the screen, over whatever is in the way. */
export const sendOff = (mind: CatMind, side: 1 | -1): void => {
  beginCat(mind, "leave", Infinity);
  mind.dir = side;
  mind.startled = 0;
  mind.yawn = 0;
};

/** Frozen a moment, fur on end. */
export const startle = (mind: CatMind, seconds = 0.7): void => {
  if (mind.jumpy > 0) return;
  mind.startled = seconds;
  mind.jumpy = 5;
  mind.say = "surprise";
  mind.crouch = undefined;
};

/** What it does next, when the last thing is over. */
const next = (mind: CatMind, situation: CatSituation): void => {
  const { random, pointer, toy, view, walker, body } = situation;
  const was = mind.activity;
  // Up from a nap, a yawn and a good stretch first.
  if ((was === "sleep" || was === "loaf") && chance(random, 0.7)) {
    beginCat(mind, "stretch", 1.5);
    mind.yawn = 1.1;
    return;
  }
  // It kneaded its spot: now it lies down on it.
  if (was === "knead") {
    beginCat(mind, "loaf", between(random, 6, 14));
    return;
  }
  if (was === "sulk") {
    beginCat(mind, "groom", between(random, 2.5, 4));
    return;
  }
  const center = walker.x + body.width / 2;
  const pointerNear =
    pointer !== undefined &&
    Math.abs(pointer.x - center) < 420 &&
    pointer.y > view.y &&
    pointer.y < view.y + view.height;
  const sleepy = situation.night === true ? 2 : 1;
  const likes = LIKES[situation.temper ?? "curious"];
  // Sleep comes on slowly: none of it just after it woke (or arrived), more the longer it is up.
  // Late at night it comes sooner.
  const up = mind.awake * sleepy;
  const drowsy = Math.max(0, Math.min(1, (up - WIDE_AWAKE) / (DROWSY_AFTER - WIDE_AWAKE)));
  const choices: [CatActivity, number][] = [
    ["stroll", likes.stroll],
    // Not sleepy yet, it sits about instead.
    ["sit", likes.sit + likes.sleep * sleepy * (1 - drowsy) * 0.8],
    ["groom", likes.groom],
    ["loaf", likes.loaf * sleepy * (0.4 + 0.6 * drowsy)],
    ["sleep", likes.sleep * sleepy * drowsy],
    ["beg", pointerNear ? likes.beg : 0],
    ["watch", pointerNear && (pointer?.still ?? 9) < 4 ? likes.watch : 0],
    ["play", likes.play],
    // The mad half-hour comes at night.
    ["zoom", likes.zoom * sleepy],
  ];
  const total = choices.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  let pick: CatActivity = "sit";
  for (const [activity, weight] of choices) {
    roll -= weight;
    if (roll < 0) {
      pick = activity;
      break;
    }
  }
  // It settles only where all of it has something under it: else it walks on a little.
  const settles = pick === "sit" || pick === "groom" || pick === "loaf" || pick === "sleep";
  const footing = walker.hipGround !== undefined && walker.chestGround !== undefined;
  if (settles && walker.mode === "ground" && !footing) pick = "stroll";
  switch (pick) {
    case "stroll": {
      // Half its walks are outings: it looks around for somewhere higher to go, and leaps up.
      const perch = chance(random, OUTING) ? perchNear(mind, situation) : undefined;
      if (perch !== undefined) {
        beginCat(mind, "leap", 4);
        mind.perch = perch;
        break;
      }
      // Now and then, with a wall near and none climbed lately, the outing is a climb.
      const wall = mind.weary <= 0 ? wallNear(situation) : 0;
      if (wall !== 0 && chance(random, CLIMBS[situation.temper ?? "curious"])) {
        takeTo(mind, wall);
        break;
      }
      beginCat(mind, "stroll", between(random, 2.5, 6));
      mind.timer = 0;
      break;
    }
    case "sit":
      beginCat(mind, "sit", between(random, 3, 8));
      if (sleepy > 1 && chance(random, 0.4)) mind.yawn = 1.1;
      break;
    case "watch":
      beginCat(mind, "watch", between(random, 3, 7));
      break;
    case "groom":
      beginCat(mind, "groom", between(random, 2.5, 5));
      break;
    case "loaf":
      // A good spot is kneaded first.
      if (chance(random, 0.4)) beginCat(mind, "knead", between(random, 2.2, 3.6));
      else beginCat(mind, "loaf", between(random, 5, 12));
      break;
    case "sleep":
      beginCat(mind, "sleep", between(random, 14, 32) * sleepy);
      break;
    case "beg":
      beginCat(mind, "beg", between(random, 6, 10), "question");
      break;
    case "play":
      beginCat(mind, "play", between(random, 6, 11));
      // Its own toy, or the one lying near, where its paws can get at it; else it pulls a new
      // one out.
      if (
        toy === undefined ||
        Math.abs(centerX(toy) - center) > EYE_REACH ||
        Math.abs(toy.y + toy.height / 2 - (walker.y + body.height / 2)) > body.height * 1.2
      ) {
        mind.wantsToy = true;
      }
      break;
    case "zoom":
      beginCat(mind, "zoom", between(random, 2.2, 4));
      mind.dir = chance(random, 0.5) ? 1 : -1;
      mind.timer = between(random, 0.5, 1.1);
      break;
    default:
      beginCat(mind, pick, between(random, 2, 4));
  }
};

/** Somewhere higher within a leap, either way (the nearer first), if it stands on the ground. */
const perchNear = (mind: CatMind, situation: CatSituation): Perch | undefined => {
  const { world, body, walker, random } = situation;
  if (walker.mode !== "ground") return undefined;
  const first: Direction = chance(random, 0.5) ? 1 : -1;
  const look = (dir: Direction) =>
    perchAhead(world, body, walker, dir, LEAP_RISE * body.scale, LEAP_REACH * body.scale);
  const found = look(first) ?? look(first === 1 ? -1 : 1);
  if (found !== undefined) mind.dir = found.x > walker.x + body.width / 2 ? 1 : -1;
  return found;
};

/** A wall is something it could neither jump onto nor hook the top of. */
const wallHeight = (body: Physique): number => jumpHeight(body) + body.height;
/** The side of something is worth climbing from this height up. */
const climbHeight = (body: Physique): number => CLIMB_FROM * body.scale;

/** The side a wall within a short walk is on (the nearer way it faces first), if it stands. */
const wallNear = (situation: CatSituation): Direction => {
  const { world, body, walker } = situation;
  if (walker.mode !== "ground") return 0;
  const look = (dir: Direction) =>
    wallWithin(
      world,
      body,
      walker,
      dir,
      WALL_REACH * body.scale,
      climbHeight(body),
      WALL_LEAP * body.scale,
    );
  const back: Direction = walker.face === 1 ? -1 : 1;
  return look(walker.face) ? walker.face : look(back) ? back : 0;
};

/** Sets off to climb the wall on that side. */
const takeTo = (mind: CatMind, wall: Direction): void => {
  beginCat(mind, "climb", 14);
  mind.wall = wall;
  mind.dir = wall;
};

const towards = (from: number, to: number, close: number): Direction =>
  Math.abs(to - from) < close ? 0 : to > from ? 1 : -1;

const input = {
  dir: 0 as Direction,
  jump: false,
  up: false,
  down: false,
  back: false,
  spring: 1,
  grab: false,
};
const act = (dir: Direction, jump = false, up = false, back = false, spring = 1): Input => {
  input.dir = dir;
  input.jump = jump;
  input.up = up;
  input.down = false;
  input.back = back;
  input.spring = spring;
  input.grab = false;
  return input;
};
/** The same, ready to catch hold of what it comes up against in the air. */
const reach = (dir: Direction, jump = false, spring = 1): Input => {
  act(dir, jump, false, false, spring);
  input.grab = true;
  return input;
};
/** Down: off a ledge it hangs from, or sliding down a wall. */
const lower = (): Input => {
  act(0);
  input.down = true;
  return input;
};

/** The highest a jump takes its feet, px. */
const jumpHeight = (body: Physique): number => (body.jump * body.jump) / (2 * body.gravity);

/**
 * On a wall. It climbs in spells with rests between them, looking about; from a rest it may kick
 * across to a ledge it sees. When it has had enough (or its head nears the top of the screen) it
 * comes off: sliding down, or letting go when the ground is not far. A page that jumps under it
 * shakes it off.
 */
const clingOn = (mind: CatMind, situation: CatSituation, dt: number): Input => {
  const { walker, body, world, view, random } = situation;
  const anchor = walker.anchor;
  if (anchor === undefined || anchor.wall === 0) return STILL;
  const away: Direction = anchor.wall === 1 ? -1 : 1;
  if (mind.clung === 0) {
    mind.grip = between(random, ...GRIP);
    mind.rest = between(random, 0.25, 0.6);
    mind.timer = between(random, ...CLIMB_SPELL);
    mind.cooldown = 0.6;
    mind.wayDown = undefined;
    mind.weary = between(random, ...WEARY);
  }
  mind.clung += dt;
  if ((situation.scroll ?? 0) > STARTLING_SCROLL) {
    startle(mind);
    return act(away);
  }
  if (mind.wayDown === "slide") return lower();
  if (mind.wayDown === "drop") return act(away);

  const { hip, head } = walker.rig;
  const topped = head.y - head.radius < view.y + WALL_TOP;
  if (mind.clung > mind.grip || topped) {
    // Enough: down it goes. Near the ground it just lets go; higher up it mostly slides.
    const near = groundBelow(world, hip.x, hip.y, hip.y + SAFE_DROP * 0.5) !== undefined;
    mind.wayDown = near || chance(random, 0.3) ? "drop" : "slide";
    beginCat(mind, "sit", between(random, 2, 4));
    return STILL;
  }
  if (mind.rest > 0) {
    mind.rest -= dt;
    if (mind.cooldown <= 0) {
      // From a rest it looks across: a ledge within a kick, and off it may go.
      mind.cooldown = 0.6;
      const feet = hip.y + body.leg;
      const perch = ledgeAcross(
        world,
        body,
        anchor.x,
        feet,
        away,
        KICK_REACH * body.scale,
        KICK_RISE * body.scale,
        KICK_DROP * body.scale,
      );
      if (perch !== undefined && chance(random, KICKS)) {
        const rise = Math.max(0, feet - perch.y) + body.radius * 2.5;
        beginCat(mind, "leap", 4);
        mind.perch = perch;
        mind.dir = away;
        return act(away, true, false, false, Math.sqrt(Math.min(1, rise / jumpHeight(body))));
      }
    }
    return STILL;
  }
  if (mind.timer <= 0) {
    mind.rest = between(random, ...WALL_REST);
    mind.timer = between(random, ...CLIMB_SPELL);
  }
  return act(0, false, true);
};

/**
 * One end of it hangs in a gap while the other stands. Its hind end slipped in, or its front sank
 * where it was not going anywhere: a mishap. It is startled, then makes up its mind once: it
 * scrambles back up (most times), or lets itself down into the gap. Walking front first off an
 * edge is no mishap, only the way down, unless it goes on too long.
 */
const mishap = (mind: CatMind, situation: CatSituation, dt: number): Input | undefined => {
  const { walker, world, body, random } = situation;
  const hipOn = walker.hipGround !== undefined;
  const chestOn = walker.chestGround !== undefined;
  if (mind.descent !== undefined && walker.mode === "ground") {
    // Down a drop backwards: round it turns, and back over the edge it goes. (In the air it
    // grabs for the edge; hanging from it, it lets go: see `thinkCat`.)
    mind.hung += dt;
    // Down once it stands on something again (sliding over the edge is not landing), or when it
    // has taken too long over it.
    const down = mind.descent === "drop" && (hipOn || chestOn);
    if (down || mind.hung > LOWERING_FOR) {
      mind.descent = undefined;
      mind.hung = 0;
      return undefined;
    }
    if (mind.descent === "drop") return STILL;
    if (mind.descent === "turn" && walker.face === mind.dir) {
      return act(mind.dir === 1 ? -1 : 1);
    }
    mind.descent = "back";
    return act(0, false, false, true);
  }
  // Lying down, it drapes over whatever is there: an end of it hanging is how it lies.
  if (mind.activity === "sleep" || mind.activity === "loaf") {
    mind.hung = 0;
    mind.wayOut = undefined;
    return undefined;
  }
  if (walker.mode === "ground" && !hipOn && !chestOn) {
    // Down on its side with nothing under its feet (a bad landing, a tight spot): up it hops.
    mind.hung += dt;
    mind.wayOut = undefined;
    if (mind.hung < FALLEN_FOR) return undefined;
    mind.hung = 0;
    return act(0, true);
  }
  if (walker.mode !== "ground" || hipOn === chestOn || walker.scramble > 0) {
    mind.hung = 0;
    mind.wayOut = undefined;
    if (walker.mode === "ground") mind.peer = undefined;
    return undefined;
  }
  const onItsWay = hipOn && mind.dir === walker.face && catMoves(mind.activity);
  if (onItsWay) {
    // Its front is over an edge on its way somewhere. Strolling, it mostly stops to peer over,
    // leaning down; then on it goes, front first.
    mind.peer ??=
      mind.activity === "stroll" && chance(random, 0.65) ? between(random, 0.6, 1.5) : 0;
    if (mind.peer > 0) {
      mind.peer -= dt;
      mind.glanceX = 1;
      mind.glanceY = 1;
      if (mind.peer > 0) return act(0);
      // It has had its look. A deep drop it sometimes takes backwards.
      const deep = !groundAhead(world, body, walker, walker.face, body.height * LOWERS_FROM);
      if (deep && chance(random, LOWERS)) {
        mind.descent = "turn";
        mind.hung = 0;
      }
      return act(0);
    }
    mind.hung = 0;
    return undefined;
  }
  mind.hung += dt;
  if (mind.hung < HUNG_FOR) return undefined;
  if (mind.wayOut === undefined) {
    mind.wayOut = chance(random, 0.3) ? "in" : "up";
    // A slip is a surprise, but not every few seconds on rough ground.
    if (mind.jumpy <= 0) {
      mind.say = "surprise";
      mind.jumpy = 8;
    }
    mind.crouch = undefined;
    // Whatever it was doing, it is over.
    if (!catMoves(mind.activity)) beginCat(mind, "sit", between(random, 1.5, 3));
  }
  // Stuck half in: a jump gets it out of anything.
  if (mind.hung > HUNG_TOO_LONG) {
    mind.hung = 0;
    return act(0, true);
  }
  // Its hind end hangs: forwards is out, backwards is in. Its front hangs: the other way round.
  if (mind.wayOut === "up")
    return hipOn ? act(0, false, true, true) : act(walker.face, false, true);
  return hipOn ? act(walker.face) : act(0, false, false, true);
};

/** The input for this step. */
export const thinkCat = (mind: CatMind, situation: CatSituation, dt: number): Input => {
  const { walker, body, world, view, random, pointer } = situation;
  mind.left -= dt;
  mind.timer -= dt;
  mind.cooldown -= dt;
  mind.swatAge += dt;
  mind.bored -= dt;
  mind.startled -= dt;
  mind.jumpy -= dt;
  mind.yawn -= dt;
  mind.awake = mind.activity === "sleep" ? 0 : mind.awake + dt;
  mind.swat = false;

  if (walker.mode === "held") {
    mind.hung = 0;
    mind.descent = undefined;
    return STILL;
  }
  mind.weary -= dt;
  if (walker.mode === "cling") return clingOn(mind, situation, dt);
  mind.clung = 0;
  if (walker.mode === "hang") {
    if (mind.hanging === 0) {
      // An edge it caught as it fell: it dangles a moment, and may let go. One it leapt for, or
      // climbed to, it pulls itself onto at once.
      const lowering = mind.descent !== undefined;
      if (lowering) mind.descent = "drop";
      const caught = (mind.catches === true || lowering) && mind.activity !== "leave";
      mind.dangle = caught ? between(random, ...DANGLES) : 0.3;
      mind.letsGo = caught && (lowering || chance(random, LETS_GO));
    }
    mind.hanging += dt;
    if (mind.hanging < mind.dangle) return STILL;
    if (mind.letsGo) {
      mind.catches = false;
      return lower();
    }
    mind.catches = false;
    return act(walker.face, false, true);
  }
  mind.hanging = 0;
  // Its front is up on a ledge: on it goes, its hind end scrambling after it.
  if (walker.scramble > 0) return act(walker.face, false, true);
  // Off the ground, the drop it chose is behind it: the next edge is a new choice.
  if (walker.mode !== "ground") mind.hopping = false;
  const standing = walker.hipGround !== undefined || walker.chestGround !== undefined;
  if (walker.mode === "ground") {
    if (standing) mind.catches = undefined;
  } else if (walker.fall > 0 && mind.activity !== "leap" && mind.activity !== "leave") {
    // Falling: it may make a grab for the edge of a ledge it passes.
    if (mind.descent !== undefined) {
      // Backed over an edge: its front paws take hold of it as it goes. (A hop of its body as
      // it turns or backs is not that yet.)
      if (mind.descent === "back" && walker.fall > OVER_THE_EDGE) {
        mind.descent = "drop";
        mind.catches = true;
      }
      if (mind.descent !== "drop") return reach(0);
    }
    mind.catches ??= chance(random, CATCHES);
    if (mind.catches && walker.fall < CATCH_WITHIN) return reach(0);
  }

  const center = walker.x + body.width / 2;
  const asleep = mind.activity === "sleep";

  // The page jumps under it: it freezes, fur on end.
  if (!asleep && walker.mode === "ground" && (situation.scroll ?? 0) > STARTLING_SCROLL) {
    startle(mind);
  }
  if (mind.startled > 0) return STILL;
  // A hard landing takes a moment to gather itself from.
  if (walker.mode === "ground" && walker.squash > HARD_LANDING) return STILL;

  const slipped = mishap(mind, situation, dt);
  if (slipped !== undefined) return slipped;

  // The pointer wiggling near it is prey.
  const { head } = walker.rig;
  const pointerSpeed = pointer === undefined ? 0 : Math.hypot(pointer.vx ?? 0, pointer.vy ?? 0);
  const pointerNear =
    pointer !== undefined &&
    Math.abs(pointer.x - head.x) < PREY_REACH &&
    Math.abs(pointer.y - head.y) < PREY_REACH / 2;
  const idle =
    mind.activity === "sit" ||
    mind.activity === "watch" ||
    mind.activity === "stroll" ||
    mind.activity === "groom" ||
    mind.activity === "loaf";
  if (
    pointerNear &&
    idle &&
    mind.bored <= 0 &&
    walker.mode === "ground" &&
    pointerSpeed > PREY_SPEED[0] &&
    pointerSpeed < PREY_SPEED[1] &&
    chance(random, PROWL[situation.temper ?? "curious"] * dt)
  ) {
    beginCat(mind, "hunt", between(random, 5, 9));
  }
  // The pointer is prey while it hunts; else its toy is.
  const toy: ToySight | undefined =
    mind.activity === "hunt"
      ? pointer === undefined
        ? undefined
        : {
            x: pointer.x,
            y: pointer.y,
            width: 0,
            height: 0,
            vx: pointer.vx ?? 0,
            vy: pointer.vy ?? 0,
            held: false,
          }
      : situation.toy;

  // A toy flying past catches its eye.
  const busy =
    mind.activity === "play" ||
    mind.activity === "hunt" ||
    mind.activity === "purr" ||
    mind.activity === "climb" ||
    mind.activity === "leave" ||
    asleep;
  if (toy !== undefined && !toy.held && !busy && mind.bored <= 0 && walker.mode === "ground") {
    const speed = Math.hypot(toy.vx, toy.vy);
    if (speed > EYE_CATCHING && Math.abs(centerX(toy) - center) < EYE_REACH) {
      beginCat(mind, "play", between(random, 6, 10), "surprise");
    }
  }

  // High on the screen it makes its way down into view, unless it sleeps or purrs there.
  const high = highUp(walker, body, view);
  const settled = asleep || mind.activity === "purr";
  if (high && !catMoves(mind.activity) && !settled) {
    beginCat(mind, "stroll", 3);
  }
  if (mind.left <= 0) next(mind, situation);

  // Awake, it follows the pointer with its eyes when it moves nearby.
  const looks =
    pointer !== undefined &&
    !asleep &&
    pointer.still < 2.5 &&
    Math.hypot(pointer.x - head.x, pointer.y - head.y) < LOOK_REACH;
  if (looks) {
    mind.glanceX = Math.max(-1, Math.min(1, ((pointer.x - head.x) / 90) * walker.face));
    mind.glanceY = Math.max(-1, Math.min(1, (pointer.y - head.y) / 90));
  }

  switch (mind.activity) {
    case "stroll": {
      if (high && walker.mode === "ground") {
        // The way down: it picks the nearest edge and keeps to it a while (looking again every
        // step, two edges just as near would take turns, and it would never set off).
        if (mind.dir === 0 || mind.timer <= 0) {
          const edge = nearestEdge(world, body, walker);
          if (edge !== 0) mind.dir = edge;
          mind.timer = EDGE_HOLDS;
        }
      } else if (mind.timer <= 0) {
        mind.timer = between(random, 1.5, 4);
        // Now and then it stops on the way to look around.
        mind.dir = chance(random, 0.2) ? 0 : chance(random, 0.5) ? 1 : -1;
        // Now and then it looks for somewhere higher to go, and leaps up there.
        const perch =
          walker.mode === "ground" && mind.dir !== 0 && chance(random, EXPLORE)
            ? perchAhead(
                world,
                body,
                walker,
                mind.dir,
                LEAP_RISE * body.scale,
                LEAP_REACH * body.scale,
              )
            : undefined;
        if (perch !== undefined) {
          beginCat(mind, "leap", 4);
          mind.perch = perch;
        }
      }
      break;
    }
    case "zoom": {
      // Tearing about: there and back, over whatever is in the way.
      if (mind.timer <= 0 || walker.blocked === mind.dir) {
        mind.timer = between(random, 0.5, 1.2);
        mind.dir = mind.dir === 1 ? -1 : 1;
      }
      if (walker.mode === "ground" && mind.cooldown <= 0 && chance(random, 0.9 * dt)) {
        mind.cooldown = 0.8;
        return act(mind.dir, true);
      }
      return act(mind.dir);
    }
    case "leap": {
      // Up to somewhere higher: close in, take off, steer to it in the air.
      const perch = mind.perch;
      if (perch === undefined) {
        mind.left = 0;
        break;
      }
      const gap = perch.x - center;
      const toward: Direction = gap >= 0 ? 1 : -1;
      const feet = walker.y + body.height;
      if (walker.mode === "ground") {
        if (Math.abs(feet - perch.y) < 4 && Math.abs(gap) < body.width) {
          // Made it: a look around from up here.
          beginCat(mind, "sit", between(random, 2, 5));
          break;
        }
        if (Math.abs(gap) > TAKE_OFF * body.scale) {
          mind.dir = toward;
          break;
        }
        if (mind.cooldown > 0 || walker.turn !== undefined || walker.face !== toward) {
          mind.dir = walker.face !== toward ? toward : 0;
          break;
        }
        mind.cooldown = 0.6;
        mind.dir = toward;
        return act(toward, true);
      }
      mind.dir = Math.abs(gap) < 4 ? 0 : toward;
      break;
    }
    case "climb": {
      // To the wall it picked and onto it; on the wall, `clingOn` thinks. Back on the ground with
      // the climb behind it (over the top, or the wall gone), it has a look around.
      if (walker.mode === "ground" && mind.weary > 0) {
        beginCat(mind, "sit", between(random, 2, 5));
        break;
      }
      mind.dir = mind.wall;
      if (walker.mode === "air") return reach(mind.wall);
      // Where the ground ends short of its wall, it leaps the gap at it.
      if (mind.cooldown <= 0 && !groundAhead(world, body, walker, mind.wall, body.stepUp * 2)) {
        mind.cooldown = 0.8;
        return reach(mind.wall, true, WALL_JUMP);
      }
      break;
    }
    case "leave":
      break;
    case "beg": {
      if (pointer === undefined) {
        mind.left = 0;
        break;
      }
      mind.dir = towards(center, pointer.x, BEG_NEAR);
      if (mind.dir === 0) {
        mind.glanceY = -0.8;
        if (chance(random, 0.25 * dt)) mind.say = "heart";
      }
      break;
    }
    case "play":
    case "hunt": {
      if (toy === undefined) {
        // A toy is on its way out (asked for this step); without one, playtime is over.
        if (!mind.wantsToy) mind.left = 0;
        mind.dir = 0;
        break;
      }
      // Prey that holds still long enough is no fun: it sits and watches it instead.
      if (mind.activity === "hunt" && pointer !== undefined && pointer.still > 2.5) {
        beginCat(mind, "watch", between(random, 2, 5));
        break;
      }
      const gap = centerX(toy) - center;
      const toward: Direction = gap >= 0 ? 1 : -1;
      const distance = Math.abs(gap);
      // How far over or under it the toy is: it plays with what its paws can reach, not with a
      // toy lying a floor below it.
      const feet = walker.y + body.height;
      const apart = toy.y + toy.height / 2 - (feet - body.height / 2);
      const level = Math.abs(apart) < body.height * 1.2;
      if (!toy.held && !level && distance < POUNCE_FROM[1]) {
        // Right over it or under it, and out of reach: it watches it a moment, then lets it be.
        mind.dir = walker.face === toward || distance < SWAT_REACH ? 0 : toward;
        mind.crouch = undefined;
        mind.glanceX = 1;
        mind.glanceY = apart > 0 ? 1 : -1;
        mind.left = Math.min(mind.left, OUT_OF_REACH);
        break;
      }
      if (toy.held) {
        // In the visitor's hand: it sits and watches it, head up.
        mind.dir = walker.face === toward ? 0 : toward;
        mind.crouch = undefined;
        mind.glanceY = -1;
        break;
      }
      if (mind.crouch !== undefined) {
        mind.dir = walker.face === toward ? 0 : toward;
        mind.crouch -= dt;
        if (mind.crouch > 0 || walker.mode !== "ground" || walker.face !== toward) break;
        mind.crouch = undefined;
        mind.cooldown = 0.9;
        return act(toward, true);
      }
      if (distance > SWAT_REACH * Math.max(1, body.scale)) {
        mind.dir = toward;
        const [near, far] = POUNCE_FROM;
        if (
          walker.mode === "ground" &&
          distance > near &&
          distance < far &&
          mind.cooldown <= 0 &&
          chance(random, 1.2 * dt)
        ) {
          mind.crouch = between(random, 0.45, 0.9);
          mind.dir = 0;
        }
      } else {
        mind.dir = walker.face === toward ? 0 : toward;
        if (walker.mode === "ground" && mind.cooldown <= 0 && walker.face === toward) {
          mind.swat = true;
          mind.swatAge = 0;
          mind.cooldown = between(random, 0.5, 1.2);
        }
      }
      break;
    }
    case "sleep":
      mind.glanceX = 0;
      mind.glanceY = 0;
      if (chance(random, 0.2 * dt)) mind.say = "sleep";
      return STILL;
    case "sulk":
      // It will not look at you.
      mind.glanceX = -1;
      mind.glanceY = 0.2;
      return STILL;
    case "watch":
      if (!looks && chance(random, 0.5 * dt)) mind.left = Math.min(mind.left, 1);
      return STILL;
    case "sit":
    case "loaf":
    case "groom":
    case "knead":
    case "stretch":
    case "purr":
      if (!looks && chance(random, 0.5 * dt)) {
        mind.glanceX = between(random, -1, 1);
        mind.glanceY = between(random, -0.6, 0.2);
      }
      return STILL;
  }

  const dir = mind.dir;
  if (walker.mode === "ground" && dir !== 0) {
    if (walker.blocked === dir && mind.cooldown <= 0) {
      const most = jumpHeight(body);
      const rise = riseAhead(world, body, walker, dir, most);
      const strolling = mind.activity === "stroll";
      const wall = rise === undefined && wallAhead(world, body, walker, dir, wallHeight(body));
      if (mind.activity === "climb") {
        // At the foot of what it means to climb: it jumps at it and takes hold.
        mind.cooldown = 0.8;
        return reach(dir, true, WALL_JUMP);
      }
      // The side of something tall: now and then it climbs it instead of clearing it in a jump.
      const tall = wall || (rise !== undefined && rise > climbHeight(body));
      const keen =
        strolling &&
        tall &&
        mind.weary <= 0 &&
        chance(random, CLIMBS[situation.temper ?? "curious"]) &&
        wallAhead(world, body, walker, dir, climbHeight(body));
      if (keen) {
        takeTo(mind, dir);
        return act(dir);
      }
      if (wall && strolling) {
        // A wall, not something to jump onto: it turns back.
        mind.dir = dir === 1 ? -1 : 1;
        mind.timer = between(random, 1.5, 4);
        return act(mind.dir);
      }
      // Up onto whatever is in the way: cats jump well, and no higher than they need to. Now and
      // then it jumps a little short instead, hooks the edge and scrambles up.
      mind.cooldown = 0.6;
      const scrambles =
        rise !== undefined &&
        rise > SCRAMBLE_FROM * body.scale &&
        strolling &&
        chance(random, SCRAMBLES);
      const need =
        rise === undefined ? most : scrambles ? rise - body.radius * 1.2 : rise + body.radius * 2.5;
      return act(dir, true, false, false, Math.sqrt(Math.min(1, need / most)));
    } else if (
      mind.activity === "stroll" &&
      !high &&
      !groundAhead(world, body, walker, dir, SAFE_DROP)
    ) {
      // A long way down. Landing still in view, it may hop down: it lands on its feet. Else,
      // with somewhere safer behind it, it stops at the edge or turns back; with nowhere safer
      // (a post, the top of a letter) it jumps down after all.
      const toBottom = view.y + view.height - (walker.y + body.height);
      const inView = toBottom > 0 && groundAhead(world, body, walker, dir, toBottom);
      const back: Direction = dir === 1 ? -1 : 1;
      if (!mind.hopping) {
        mind.hopping = inView && chance(random, HOP_DOWN);
        if (!mind.hopping && groundAhead(world, body, walker, back, SAFE_DROP)) {
          mind.dir = chance(random, 0.5) ? 0 : back;
          mind.timer = between(random, 1, 3);
        }
      }
    }
  }
  return act(mind.dir);
};
