/**
 * The fixed views an object can be turned to, and the motions that move it about its view. Pure
 * functions, no DOM.
 */
import { TA_PERSPECTIVE, type TaPose } from "./pose";

/** The named views: each says which of the object's sides it shows. */
export const TA_VIEWS = [
  "front",
  "top",
  "bottom",
  "left",
  "right",
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
] as const;
export type TaView = (typeof TA_VIEWS)[number];

/** The largest custom turn about each axis, degrees. */
export const TA_MOST_TURN = 60;

/** A view as the page wrote it, read: one of the named views, or two angles of the page's own. */
export type TaViewSpec =
  { readonly name: TaView } | { readonly across: number; readonly up: number };

/** The view of an object that names none, or one that cannot be read. */
export const TA_DEFAULT_VIEW: TaView = "bottom";

/**
 * Reads a `view`: a named view, or two angles in degrees, written `20 -10`, `20,-10` or
 * `[20, -10]`. The first turns the object sideways (positive shows its right side), the second
 * up and down (positive shows its top side); each is held within `TA_MOST_TURN`.
 *
 * @param text - What the page wrote.
 * @returns The view; the default one for anything that is neither.
 */
export const taReadView = (text: string): TaViewSpec => {
  const written = text.trim().toLowerCase();
  if ((TA_VIEWS as readonly string[]).includes(written)) return { name: written as TaView };
  const pair = /^\[?\s*(-?(?:\d+\.?\d*|\.\d+))\s*(?:,|\s)\s*(-?(?:\d+\.?\d*|\.\d+))\s*\]?$/.exec(
    written,
  );
  if (pair === null) return { name: TA_DEFAULT_VIEW };
  const held = (value: string | undefined): number =>
    Math.max(-TA_MOST_TURN, Math.min(TA_MOST_TURN, Number(value))) + 0;
  return { across: held(pair[1]), up: held(pair[2]) };
};

/** The ways an object moves. */
export const TA_MOTIONS = ["tilt", "scroll", "float", "none"] as const;
export type TaMotion = (typeof TA_MOTIONS)[number];

/** The turn of a view that shows one side, and of one that shows two, degrees. */
const ONE_SIDE = 30;
const TWO_SIDES = 21;

/**
 * How far an edge of the face may move toward or away from the viewer, px. A small object takes
 * the full turn; a large one turns less, so its content never leans far enough to be hard to read.
 */
const VIEW_TRAVEL = 46;
const MOTION_TRAVEL = 30;

/** The largest turn a motion adds, degrees. */
const MOTION_TURN = 12;

const DEGREES = 180 / Math.PI;

/**
 * How far the far edge may look narrower than the near one, px on each side: what bounds the turn
 * of a face much longer along the axis it turns about (a wide banner leaning back).
 */
const KEYSTONE = 12;

/**
 * The largest turn that keeps an edge `span / 2` from the axis within `travel` px of the page,
 * and the perspective it causes along `length` within `KEYSTONE`.
 */
const turnWithin = (wanted: number, span: number, length: number, travel: number): number => {
  const bound = Math.min(travel, (KEYSTONE * TA_PERSPECTIVE) / Math.max(1, length / 2));
  return Math.min(wanted, Math.asin(Math.min(1, bound / Math.max(1, span / 2))) * DEGREES);
};

/**
 * The turn of a view, for a face of a size.
 *
 * @param spec - The view: a named one, sized to the face, or the page's own angles, as they are.
 * @param width - The face's width, px.
 * @param height - The face's height, px.
 * @returns Its pitch and yaw, degrees. Showing the bottom side is a positive pitch; showing the
 *   left side is a positive yaw.
 */
export const taViewTurn = (
  spec: TaView | TaViewSpec,
  width: number,
  height: number,
): { pitch: number; yaw: number } => {
  const read = typeof spec === "string" ? { name: spec } : spec;
  // Angles of the page's own are taken as they are: a positive pitch shows the bottom side and a
  // positive yaw the left one, so both are the page's numbers turned around.
  if (!("name" in read)) return { pitch: -read.up + 0, yaw: -read.across + 0 };
  const view = read.name;
  const vertical = view.startsWith("top") ? -1 : view.startsWith("bottom") ? 1 : 0;
  const horizontal = view.endsWith("left") ? 1 : view.endsWith("right") ? -1 : 0;
  const wanted = vertical !== 0 && horizontal !== 0 ? TWO_SIDES : ONE_SIDE;
  // "+ 0" keeps a view that does not turn at 0, never -0.
  return {
    pitch: vertical * turnWithin(wanted, height, width, VIEW_TRAVEL) + 0,
    yaw: horizontal * turnWithin(wanted, width, height, VIEW_TRAVEL) + 0,
  };
};

/** The largest turn a motion adds to a face of a size, about each axis, degrees. */
export const taMotionTurn = (width: number, height: number): { pitch: number; yaw: number } => ({
  pitch: turnWithin(MOTION_TURN, height, width, MOTION_TRAVEL),
  yaw: turnWithin(MOTION_TURN, width, height, MOTION_TRAVEL),
});

const clampUnit = (value: number): number => Math.max(-1, Math.min(1, value));

/**
 * Tilt: the spot under the pointer sinks away, as if pressed.
 *
 * @param rest - The view's pose.
 * @param turn - The largest turn, from `taMotionTurn`.
 * @param nx - The pointer across the face, -1 (left edge) to 1 (right edge).
 * @param ny - The pointer down the face, -1 (top edge) to 1 (bottom edge).
 */
export const taTiltPose = (
  rest: TaPose,
  turn: { pitch: number; yaw: number },
  nx: number,
  ny: number,
): TaPose => ({
  ...rest,
  pitch: rest.pitch - clampUnit(ny) * turn.pitch,
  yaw: rest.yaw + clampUnit(nx) * turn.yaw,
});

/**
 * Where a box is on its way through the screen: -1 as its middle crosses the bottom edge, 0 in the
 * middle of the screen, 1 at the top edge.
 *
 * @param top - The box's top on screen, px.
 * @param height - The box's height, px.
 * @param screenHeight - The screen's height, px.
 */
export const taScrollProgress = (top: number, height: number, screenHeight: number): number =>
  clampUnit(1 - (2 * (top + height / 2)) / Math.max(1, screenHeight));

/**
 * Scroll: below the middle of the screen it shows more of its top, above it more of its bottom,
 * as a thing on a shelf does while the eye passes it.
 *
 * @param rest - The view's pose.
 * @param turn - The largest turn, from `taMotionTurn`.
 * @param progress - From `taScrollProgress`.
 */
export const taScrollPose = (
  rest: TaPose,
  turn: { pitch: number; yaw: number },
  progress: number,
): TaPose => ({ ...rest, pitch: rest.pitch + clampUnit(progress) * turn.pitch });

/**
 * Float: a slow bob with a slight turn.
 *
 * @param rest - The view's pose.
 * @param turn - The largest turn, from `taMotionTurn`.
 * @param time - Seconds; each object adds a phase of its own so neighbours do not move in step.
 */
export const taFloatPose = (
  rest: TaPose,
  turn: { pitch: number; yaw: number },
  time: number,
): TaPose => ({
  pitch: rest.pitch + Math.sin(time * 0.9) * turn.pitch * 0.22,
  yaw: rest.yaw + Math.cos(time * 0.7) * turn.yaw * 0.28,
  rise: rest.rise,
  drift: rest.drift + Math.sin(time * 1.15) * 3.5,
});

/**
 * Eases a pose toward another, the same way at any frame rate.
 *
 * @param from - The pose now.
 * @param to - The pose aimed at.
 * @param dt - Seconds since the last step.
 * @param speed - How quickly it follows, per second.
 * @returns The next pose, and whether it still moves.
 */
export const taEasePose = (
  from: TaPose,
  to: TaPose,
  dt: number,
  speed = 11,
): { pose: TaPose; moving: boolean } => {
  const share = 1 - Math.exp(-speed * Math.max(0, dt));
  let moving = false;
  const ease = (a: number, b: number, rest: number): number => {
    if (Math.abs(b - a) <= rest) return b;
    moving = true;
    return a + (b - a) * share;
  };
  const pose = {
    pitch: ease(from.pitch, to.pitch, 0.02),
    yaw: ease(from.yaw, to.yaw, 0.02),
    rise: ease(from.rise, to.rise, 0.03),
    drift: ease(from.drift, to.drift, 0.03),
  };
  return { pose, moving };
};
