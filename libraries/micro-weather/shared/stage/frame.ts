/**
 * What every phenomenon is told each frame, and the shape of a phenomenon. The station steps them
 * all in one loop and draws them all on one canvas, in page pixels.
 */
import type { Rgba } from "../core/color";
import type { Random } from "../core/random";
import type { Rect } from "../core/shapes";
import type { Reading } from "../page/reader";
import type { Ground } from "./ground";
import type { Masks } from "./masks";

/** The pointer, in page pixels. */
export interface PointerState {
  readonly x: number;
  readonly y: number;
  /** Speed, px per second. */
  readonly speed: number;
  /** Whether it is over the page (a mouse that left the window, or no pointer yet, is not). */
  readonly present: boolean;
  /** Each place it passed since the last frame, in page pixels; a new stroke starts with `start`. */
  readonly trail: readonly { readonly x: number; readonly y: number; readonly start: boolean }[];
}

export interface Frame {
  /** Seconds since the last frame, at most a twentieth: a stall never makes a jump. */
  readonly dt: number;
  /** Seconds the weather has run. */
  readonly time: number;
  /** What the visitor sees, in page pixels. */
  readonly view: Rect;
  readonly reading: Reading;
  readonly ground: Ground;
  readonly masks: Masks;
  /** The ledges near the view: the only ones simulated. */
  readonly ledges: readonly number[];
  /** Reduced motion: nothing falls or drifts; only the settled state shows. */
  readonly calm: boolean;
  readonly pointer: PointerState;
  /** The phenomenon's wind across the page, px per second (positive blows to the right). */
  readonly wind: number;
  /** Its gust from fast scrolling, 0 to 1. */
  readonly gust: number;
  /** How strong the phenomenon is now: its presence as it fades in and out; rain is harder in a storm. */
  readonly strength: number;
  /** How far the phenomenon has come in, 0 to 1. */
  readonly presence: number;
  /** The phenomenon is going away (turned off, or taken off the page): what lies melts. */
  readonly leaving: boolean;
  /**
   * How much of what lies on the page shows, 0 to 1: it fades out as the phenomenon goes away and
   * back in when it is turned on again; a phenomenon new to the page lies there at once.
   */
  readonly lying: number;
  /** The color the page gave the phenomenon for everything it draws; undefined: its own colors. */
  readonly tint: Rgba | undefined;
  /** Which component's settings are in force: a number of its own for each one that takes a seat. */
  readonly seat: number;
  readonly random: Random;
  /** Draws on the air only (never over what is solid), through a scratch layer as sharp as the canvas. */
  overAir(draw: (pen: CanvasRenderingContext2D) => void, alpha?: number): void;
}

/** A phenomenon: steps with the frame, then draws in page pixels. */
export interface Weather<T> {
  /** Moves things on. */
  step(frame: Frame, settings: T): void;
  draw(pen: CanvasRenderingContext2D, frame: Frame, settings: T): void;
  /** Whether it still has something moving (falling, fading) after it is turned off. */
  readonly busy: boolean;
  /** The page was read again: whatever it keeps per rest or per pane follows. */
  reread?(ground: Ground): void;
  /** It has gone (faded out, or taken off the page): nothing of it is left on the ground. */
  clear(ground: Ground | undefined): void;
}
