/**
 * The light every object is lit by and what its material does with it. Pure data and functions,
 * no DOM.
 */
import { taTurnBack, type TaMat3, type TaVec3 } from "./pose";

/** The materials. */
export const TA_MATERIALS = ["satin", "matte", "gloss", "glass"] as const;
export type TaMaterial = (typeof TA_MATERIALS)[number];

/** What a material does with light. */
export interface TaFinish {
  /** A line for the docs. */
  readonly note: string;
  /** How bright its highlights are, 0..1. */
  readonly shine: number;
  /** How tight its highlights are: the exponent of the specular lobe. */
  readonly focus: number;
  /** How much its edges light up when seen at a slant, 0..1. */
  readonly rim: number;
  /** The width of the bevel between face and sides, px. */
  readonly bevel: number;
  /** How strong the light and shade drawn on the face are, 0..1.5. */
  readonly face: number;
  /** How much lighter than the content its sides are, 0..1: glass thins out toward its edge. */
  readonly clear: number;
  /** How bright the band of the bevel is all the way around the face, 0..1. */
  readonly ring: number;
}

export const TA_FINISHES: Readonly<Record<TaMaterial, TaFinish>> = {
  satin: {
    note: "a soft sheen, like molded plastic",
    shine: 0.34,
    focus: 22,
    rim: 0.1,
    bevel: 3,
    face: 1,
    clear: 0,
    ring: 0.02,
  },
  matte: {
    note: "no shine at all, like clay or card",
    shine: 0.05,
    focus: 6,
    rim: 0,
    bevel: 2.2,
    face: 0.62,
    clear: 0,
    ring: 0,
  },
  gloss: {
    note: "tight bright highlights, like enamel",
    shine: 0.85,
    focus: 64,
    rim: 0.2,
    bevel: 3.6,
    face: 1.35,
    clear: 0,
    ring: 0.03,
  },
  glass: {
    note: "a bright rim and clearer sides, like a thick pane",
    shine: 1,
    focus: 90,
    rim: 0.6,
    bevel: 6,
    face: 1.5,
    clear: 0.3,
    ring: 0.08,
  },
};

const unit = (v: TaVec3): TaVec3 => {
  const length = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / length, y: v.y / length, z: v.z / length };
};

/** The light of a page that chooses none: from above, a little from the left. Degrees. */
export const TA_LIGHT_ACROSS = -28;
export const TA_LIGHT_UP = 39;

/** The furthest a light may stand to a side of the viewer, degrees: it always shines from in front. */
export const TA_MOST_LIGHT = 80;

/**
 * Where a light is, as a direction from the scene toward it, from two angles with the convention
 * of a `view` of two angles: the first sideways (positive is from the right), the second up
 * (positive is from above). `0 0` is a light held where the viewer is.
 *
 * @param across - Degrees sideways.
 * @param up - Degrees up.
 */
export const taLightFrom = (across: number, up: number): TaVec3 => {
  const held = (angle: number): number =>
    (Math.max(-TA_MOST_LIGHT, Math.min(TA_MOST_LIGHT, angle)) * Math.PI) / 180;
  const a = held(across);
  const u = held(up);
  return { x: Math.sin(a) * Math.cos(u) + 0, y: -Math.sin(u) + 0, z: Math.cos(a) * Math.cos(u) };
};

/**
 * Reads the two public variables of the light, as the page's styles give them.
 *
 * @param across - The value of `--ta-light-across`.
 * @param up - The value of `--ta-light-up`.
 * @returns The light; each angle that is not a number keeps its default.
 */
export const taReadLight = (across: string, up: string): TaVec3 => {
  const angle = (text: string, fallback: number): number => {
    const written = text.trim();
    const value = /^-?(?:\d+\.?\d*|\.\d+)(?:deg)?$/.test(written)
      ? Number.parseFloat(written)
      : NaN;
    return Number.isFinite(value) ? value : fallback;
  };
  return taLightFrom(angle(across, TA_LIGHT_ACROSS), angle(up, TA_LIGHT_UP));
};

/** The key light of a page that chooses none. */
export const TA_LIGHT: TaVec3 = taLightFrom(TA_LIGHT_ACROSS, TA_LIGHT_UP);

/**
 * The direction shadows fall from under a light: the same light, held steeper, so shadows stay
 * under the object instead of running far across the page.
 *
 * @param light - The key light.
 */
export const taShadowLight = (light: TaVec3): TaVec3 =>
  unit({ x: light.x * 0.4, y: light.y * 0.55, z: 1 });

/** The direction shadows fall from under the default light. */
export const TA_SHADOW_LIGHT: TaVec3 = taShadowLight(TA_LIGHT);

/** The light as the face sees it, for the highlights and shade drawn on the face. */
export interface TaFaceLight {
  /** The light's direction across the face, -1..1: negative is from the left. */
  readonly x: number;
  /** The light's direction down the face, -1..1: negative is from above. */
  readonly y: number;
  /** The CSS angle of a gradient that runs toward the light, degrees. */
  readonly angle: number;
  /** How much more (positive) or less (negative) light the face takes than when facing the viewer. */
  readonly gain: number;
}

/**
 * The light as a turned face sees it.
 *
 * @param rotation - The face's rotation.
 * @param light - The key light; the default one when left out.
 */
export const taFaceLight = (rotation: TaMat3, light: TaVec3 = TA_LIGHT): TaFaceLight => {
  const seen = taTurnBack(rotation, light);
  const across = Math.hypot(seen.x, seen.y) || 1;
  return {
    x: seen.x / across,
    y: seen.y / across,
    angle: (Math.atan2(seen.x, -seen.y) * 180) / Math.PI,
    gain: seen.z - light.z,
  };
};

/**
 * How vivid a color is, 0 (gray) to 1: vivid objects glow onto the floor in their own color.
 *
 * @param r - Red, 0..255.
 * @param g - Green, 0..255.
 * @param b - Blue, 0..255.
 */
export const taVividness = (r: number, g: number, b: number): number => {
  const most = Math.max(r, g, b);
  const least = Math.min(r, g, b);
  if (most === 0) return 0;
  const saturation = (most - least) / most;
  // Dark colors do not glow, however saturated.
  return saturation * Math.min(1, most / 200);
};
