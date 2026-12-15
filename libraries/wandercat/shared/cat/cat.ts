/**
 * A cat: its coat and size, the body they make, its physics state, its mind, the bubble over its
 * head, the toy it plays with and how the pointer holds it.
 *
 * Its body moves with the physics in `body/` (it walks, jumps, hooks ledges, sinks into gaps,
 * falls and is thrown); what it does is its mind's (`mind`), how it carries itself its pose's
 * (`pose`), and `figure` draws it.
 */
import { newWalker, type Physique, type Walker } from "../body/body";
import type { Hold } from "../body/grab";
import { newKeeper, type Keeper } from "../body/keeper";
import { clamp } from "../core/math";
import type { Bubble } from "./bubbles";
import { coatOf, dyed, type Coat, type Dye } from "./coats";
import { newCatMind, temperOf, type CatMind, type Temper } from "./mind";

/** The box it stands in at size 1: long and low. */
const LENGTH = 28;
const HEIGHT = 20;
/** Strolling and running speeds, px/s at size 1. */
const STROLL = 52;
const DASH = 190;
/** Sizes run from small to large. */
export const MIN_SCALE = 0.5;
export const MAX_SCALE = 2.5;

export interface CatOptions {
  /** The component it belongs to: it leaves the page with it. */
  readonly cast: string;
  readonly coat?: string;
  /** Size: 1 is the usual. */
  readonly scale?: number;
  /** Its nature: what it would rather do. */
  readonly temper?: string;
  readonly x: number;
  readonly y: number;
  /** It comes in from the top of the screen, fading in, instead of starting where it is put. */
  readonly arrives?: boolean;
}

export interface Cat {
  readonly key: string;
  readonly cast: string;
  /** Its coat as it is drawn: the one it was given, or that one dyed. */
  coat: Coat;
  readonly scale: number;
  readonly temper: Temper;
  /** Its body strolling, and running after a toy (the same size, quicker legs). */
  readonly body: Physique;
  readonly dash: Physique;
  readonly walker: Walker;
  readonly mind: CatMind;
  readonly keeper: Keeper;
  hold: Hold | undefined;
  /** The bubble over its head and seconds since it appeared. */
  bubble: { readonly kind: Bubble; age: number } | undefined;
  /** The toy it plays with now. */
  toy: string | undefined;
  /** Seconds the pointer has been stroking it lately. */
  stroked: number;
  /** Seconds its trunk has been inside something solid. */
  stuck: number;
  /** It was thrown hard, and has not landed yet. */
  thrown: boolean;
  /** Seconds before the next wisp drifts off it (a heart, a Z). */
  wisp: number;
  /** How solid it is drawn, from 0 to 1: it fades in when it arrives and out when it leaves. */
  alpha: number;
  /** It comes in from the top of the screen when it is first placed. */
  readonly arrives: boolean;
  /**
   * Told to leave the page: how much of its time to get out it has used, seconds (it runs out
   * sooner while it is held up). Undefined while it stays.
   */
  leaving: number | undefined;
  /** Seconds into its leap off the screen, the last of its leaving; undefined before that. */
  exit: number | undefined;
  /** Where it is now, all of it the pointer can touch: kept up to date every step. */
  readonly box: { x: number; y: number; width: number; height: number };
}

/**
 * The body of a cat of that size: nimble (it hooks ledges and climbs them), light, and slow
 * unless it runs. Bigger cats walk and jump further in pixels, but not in proportion.
 */
export const catBody = (scale: number, speed = STROLL): Physique => {
  const size = clamp(scale, MIN_SCALE, MAX_SCALE);
  const reach = Math.sqrt(size);
  return {
    width: LENGTH * size,
    height: HEIGHT * size,
    scale: size,
    radius: 5.2 * size,
    segment: 7 * size,
    headRadius: 5 * size,
    neck: 7.9 * size,
    leg: 9.8 * size,
    walk: speed * reach,
    accel: 1740 * reach,
    airAccel: 1030 * reach,
    jump: 695 * reach,
    gravity: 1510 * reach,
    maxFall: 900 * reach,
    stepUp: 10 * size,
    ledgeGrab: true,
  };
};

export const newCat = (key: string, options: CatOptions): Cat => {
  const scale = clamp(options.scale ?? 1, MIN_SCALE, MAX_SCALE);
  const body = catBody(scale);
  const walker = newWalker(options.x, options.y, body);
  return {
    key,
    cast: options.cast,
    coat: coatOf(options.coat),
    scale,
    temper: temperOf(options.temper),
    body,
    dash: catBody(scale, DASH),
    walker,
    mind: newCatMind(),
    keeper: newKeeper(),
    hold: undefined,
    bubble: undefined,
    toy: undefined,
    stroked: 0,
    stuck: 0,
    thrown: false,
    wisp: 0,
    alpha: options.arrives === true ? 0 : 1,
    arrives: options.arrives === true,
    leaving: undefined,
    exit: undefined,
    box: { x: options.x, y: options.y, width: body.width, height: body.height },
  };
};

/** Shows a bubble over its head. */
export const say = (cat: Cat, bubble: Bubble): void => {
  cat.bubble = { kind: bubble, age: 0 };
};

/** Gives it its coat in the page's colors (or, with none, its coat as it was). */
export const dye = (cat: Cat, colors: Dye): void => {
  cat.coat = dyed(coatOf(cat.coat.name), colors);
};
