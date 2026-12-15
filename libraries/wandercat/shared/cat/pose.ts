/**
 * How a cat carries itself this moment. Two things come out of what it is doing:
 *
 * - its carriage, the stance its body works towards (how high its hips and chest stand, how long
 *   and how tense its spine is, where it holds its head and tail, what its legs do): the body
 *   eases into it, so a cat sits down, lies down and gets up rather than switching pictures;
 * - its expression, which the figure only draws: its eyes and where they look, its ears, its
 *   mouth, a paw raised to swat, the wiggle before a pounce, its breathing and its purr.
 */
import { LONG_FALL, type Carriage, type Walker } from "../body/body";
import { clamp, ease } from "../core/math";
import { hashOf } from "../core/random";
import type { CatMind } from "./mind";

export type CatEyes = "open" | "wide" | "sleepy" | "happy" | "shut";
export type CatMouth = "shut" | "tongue" | "open";

export interface CatPose {
  readonly eyes: CatEyes;
  /** Where it looks: ahead or behind, up or down, -1 to 1. */
  readonly glance: { readonly x: number; readonly y: number };
  readonly mouth: CatMouth;
  /** Its ears laid back, 0 to 1 (asleep, cross, startled). */
  readonly ears: number;
  /** An ear flicks now and then, 0 to 1. */
  readonly flick: number;
  /** A front paw raised to swat, 0 to 1. */
  readonly swat: number;
  /** A front paw lifted to its mouth, washing, 0 to 1. */
  readonly lick: number;
  /** How far the rump wiggles before a pounce, px. */
  readonly wiggle: number;
  /** Breathing, -1 to 1. */
  readonly breath: number;
  /** It purrs, 0 to 1: content, a little color in its cheek. */
  readonly purr: number;
  /** Its head tipped down (positive) or up, radians, on top of where it looks. */
  readonly tilt: number;
  /** Its fur on end, 0 to 1 (startled, tearing about, a long fall). */
  readonly puff: number;
  /** The dip of a landing, 0 to 1: its trunk a little rounder while it takes it up. */
  readonly squash: number;
}

export interface CatState {
  readonly key: string;
  readonly walker: Walker;
  readonly mind: CatMind;
  /** Seconds, the clock idle animation follows. */
  readonly time: number;
}

/** Seconds between blinks, and how long one lasts. */
const BLINK_EVERY = 4.2;
const BLINK = 0.14;
/** Seconds a swat takes. */
const SWAT_SECONDS = 0.3;

const stance = (now: Partial<Carriage>): Carriage => ({
  hip: 9.8,
  chest: 9.8,
  span: 1,
  tone: 1,
  headX: 4.6,
  headY: -6.4,
  tailLift: 0.8,
  tailCurl: 0.3,
  tailSway: 0.3,
  tailBeat: 0.55,
  arch: 0,
  grip: false,
  legs: "stand",
  ...now,
});

/** The tail lying round it on the ground. */
const WRAPPED = { tailLift: -0.3, tailCurl: -1.6, tailSway: 0.25, tailBeat: 0.4 } as const;

const STAND = stance({});
const WALK = stance({ tailLift: 0.85, tailCurl: 0.25, tailBeat: 0.6 });
const RUN = stance({ hip: 9.4, chest: 9, headX: 5.6, headY: -4.8, tailLift: 0.35, tailCurl: 0.1 });
const PLAY = stance({ headX: 5.2, headY: -5.4, tailLift: 0.45, tailSway: 0.7, tailBeat: 2.2 });
const SIT = stance({
  hip: 5.5,
  chest: 13.2,
  span: 0.8,
  headX: 3.2,
  headY: -7,
  legs: "sit",
  ...WRAPPED,
});
const BEG = stance({ ...SIT, headX: 2.4, headY: -7.6, tailSway: 0.5, tailBeat: 0.9 });
const PURR = stance({
  ...SIT,
  chest: 12.6,
  headX: 3.4,
  headY: -7.4,
  tailLift: 0.2,
  tailCurl: -0.9,
});
const GROOM = stance({ ...SIT, chest: 12.4, headX: 4.4, headY: -4.6 });
const LOAF = stance({
  hip: 5.3,
  chest: 5.6,
  span: 0.86,
  tone: 0.55,
  headX: 5,
  headY: -4.4,
  grip: true,
  legs: "tuck",
  ...WRAPPED,
});
const KNEAD = stance({ ...SIT, chest: 11, headX: 4.6, headY: -5, legs: "knead", tailLift: 0.9 });
const SLEEP = stance({
  hip: 5.2,
  chest: 5.2,
  span: 0.8,
  tone: 0.12,
  headX: 5.6,
  headY: 0.6,
  grip: true,
  legs: "tuck",
  ...WRAPPED,
  tailSway: 0.1,
  tailBeat: 0.2,
});
const STRETCH = stance({
  hip: 10.8,
  chest: 5.6,
  span: 1.12,
  headX: 6.6,
  headY: -1.6,
  tailLift: 1.05,
  tailCurl: 0.1,
  tailSway: 0.1,
  legs: "stretch",
});
const CROUCH = stance({
  hip: 7.2,
  chest: 6.2,
  span: 0.94,
  headX: 5.8,
  headY: -3.4,
  tailLift: 0.05,
  tailCurl: 0.05,
  tailSway: 0.9,
  tailBeat: 5,
  legs: "crouch",
});
const STARTLED = stance({
  hip: 11.6,
  chest: 10.8,
  span: 0.84,
  headX: 4,
  headY: -6.8,
  tailLift: 1.1,
  tailCurl: -0.15,
  tailSway: 0,
});
const AIRBORNE = stance({ headX: 5.4, headY: -4.8, tailLift: 0.5, tailCurl: 0.2, tailSway: 0 });
/** Fallen, not jumped: its back rounds and its tail trails up behind it, working for balance. */
const FALLING = stance({
  span: 0.96,
  arch: 1.1,
  headX: 5.2,
  headY: -3.8,
  tailLift: 0.9,
  tailCurl: 0.15,
  tailSway: 0.5,
  tailBeat: 3,
});
/** A long fall: back arched, spread out, tail whirling. */
const PLUNGING = stance({
  span: 0.9,
  arch: 2.3,
  headX: 5,
  headY: -2.8,
  tailLift: 1.15,
  tailCurl: -0.1,
  tailSway: 1.1,
  tailBeat: 5.5,
});
/** On a wall: stretched up along it, head back to look where it goes, tail hanging out behind. */
const CLINGING = stance({
  span: 0.98,
  headX: 4.8,
  headY: -3.6,
  tailLift: 0.7,
  tailCurl: 0.4,
  tailSway: 0.5,
  tailBeat: 1.1,
});
/** The dip of a landing: it is filled in from how hard it came down. */
const LANDING = stance({});
const landing = (squash: number): Carriage => {
  const dip = ease(Math.min(1, squash * 1.5));
  LANDING.hip = STAND.hip - 4.2 * dip;
  // Its front paws take the ground first.
  LANDING.chest = STAND.chest - 5.2 * dip;
  LANDING.span = 1 - 0.08 * dip;
  LANDING.headX = STAND.headX + 0.8 * dip;
  LANDING.headY = STAND.headY + 3 * dip;
  LANDING.tailLift = 0.8 + 0.4 * dip;
  LANDING.tailSway = 0.3 + 0.5 * dip;
  LANDING.tailBeat = 0.55 + 3 * dip;
  return LANDING;
};
const HANGING = stance({
  headX: 3.6,
  headY: -6.6,
  tailLift: 0.1,
  tailCurl: 0,
  tailSway: 0.6,
  tailBeat: 3,
});
const LIMP = stance({
  tone: 0.1,
  headX: 5,
  headY: -3,
  tailLift: 0,
  tailCurl: 0,
  tailSway: 0.3,
  tailBeat: 1,
});

/** The stance its body works towards, for what it is doing. */
export const carriageOf = (walker: Walker, mind: CatMind): Carriage => {
  if (walker.mode === "held") return LIMP;
  if (walker.mode === "hang") return HANGING;
  if (walker.mode === "cling") return CLINGING;
  if (walker.mode === "air") {
    return walker.fall <= 0 ? AIRBORNE : walker.fall > LONG_FALL ? PLUNGING : FALLING;
  }
  if (walker.squash > 0) return landing(walker.squash);
  if (mind.crouch !== undefined) return CROUCH;
  if (mind.startled > 0) return STARTLED;
  // On its way somewhere, or one end of it hanging in a gap: on its feet.
  // Only once it has hung a moment, and only really under way: a stance that changed with every
  // flicker of its footing or twitch of its body would have it fidget on the spot.
  const hung = mind.hung > 0.25;
  const moving = mind.dir !== 0 || Math.abs(walker.vx) > 25 || walker.turn !== undefined;
  switch (mind.activity) {
    case "sit":
    case "watch":
    case "sulk":
      return moving || hung ? STAND : SIT;
    case "beg":
      return moving || hung ? WALK : BEG;
    case "purr":
      return moving || hung ? STAND : PURR;
    case "groom":
      return hung ? STAND : GROOM;
    case "knead":
      return hung ? STAND : KNEAD;
    case "loaf":
      return LOAF;
    case "sleep":
      return SLEEP;
    case "stretch":
      return hung ? STAND : STRETCH;
    case "play":
    case "hunt":
      return mind.hurry && moving ? RUN : PLAY;
    case "zoom":
    case "leap":
    case "climb":
    case "leave":
      return RUN;
    default:
      return moving ? WALK : STAND;
  }
};

export const catPoseOf = (state: CatState): CatPose => {
  const { walker, mind, time } = state;
  // Each cat breathes, blinks and flicks its ears to its own rhythm.
  const own = (hashOf(state.key) % 1000) / 1000;
  const clock = time + own * 10;
  const { activity } = mind;
  const held = walker.mode === "held";
  const grounded = walker.mode === "ground";
  const clinging = walker.mode === "cling";
  const falling = walker.mode === "air" && walker.fall > 0;
  const plunging = falling && walker.fall > LONG_FALL;
  const asleep = activity === "sleep" && grounded;
  const lying = asleep || (activity === "loaf" && grounded);

  let eyes: CatEyes = "open";
  if (asleep) eyes = "shut";
  else if (activity === "purr" || activity === "groom" || activity === "knead") eyes = "happy";
  else if (activity === "loaf" || activity === "stretch") eyes = "sleepy";
  else if (
    held ||
    mind.crouch !== undefined ||
    mind.startled > 0 ||
    activity === "play" ||
    activity === "hunt" ||
    activity === "zoom" ||
    (!grounded && !clinging)
  ) {
    eyes = "wide";
  }
  if (mind.yawn > 0) eyes = "shut";
  if ((eyes === "open" || eyes === "wide") && clock % BLINK_EVERY < BLINK) eyes = "shut";
  // A slow blink at the visitor: a cat's way of saying it is content.
  if (activity === "watch" && clock % 6.5 < 0.7) eyes = "sleepy";

  const swatting = mind.swatAge < SWAT_SECONDS && grounded;
  const flickPhase = clock % 5.3;
  const washing = activity === "groom" && grounded && Math.abs(walker.vx) < 6;
  const cross = activity === "sulk" ? 0.8 : 0;

  return {
    eyes,
    // Falling, it looks where it is going to land; on a wall, where it is going.
    glance: falling
      ? { x: 0.4, y: 1 }
      : clinging
        ? { x: 1, y: 0 }
        : { x: mind.glanceX, y: mind.glanceY },
    mouth: mind.yawn > 0 ? "open" : washing ? "tongue" : "shut",
    ears: Math.max(
      lying ? 0.5 : 0,
      cross,
      mind.startled > 0 ? 1 : 0,
      held ? 0.6 : 0,
      plunging ? 0.8 : falling ? 0.35 : 0,
    ),
    flick: flickPhase < 0.18 ? Math.sin((flickPhase / 0.18) * Math.PI) : 0,
    swat: swatting ? Math.sin((mind.swatAge / SWAT_SECONDS) * Math.PI) : 0,
    lick: washing ? (Math.sin(clock * 7) + 1) / 2 : 0,
    wiggle: mind.crouch !== undefined ? Math.sin(clock * 26) * 1.2 : 0,
    breath: Math.sin(clock * (asleep ? 1.6 : 2.4)),
    purr: activity === "purr" ? 1 : 0,
    tilt:
      (washing ? 0.5 : 0) +
      (asleep ? 0.35 : 0) +
      (activity === "purr" ? -0.25 : 0) +
      (falling || clinging ? 0 : clamp(mind.glanceY, -1, 1) * 0.22),
    puff: Math.max(mind.startled > 0 ? 1 : 0, activity === "zoom" ? 0.6 : 0, plunging ? 0.4 : 0),
    squash: grounded ? walker.squash : 0,
  };
};
