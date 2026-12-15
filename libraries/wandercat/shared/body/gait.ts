/**
 * A cat's paws. Each one is somewhere of its own on the page: planted, it stays exactly where it
 * was put down while the body moves on over it, and when the body has gone too far it lifts,
 * swings ahead and comes down on whatever ground is there (the curve of a letter, the next step
 * up). The two paws of a pair never swing at once. Over a gap a paw finds nothing and hangs.
 *
 * Off its feet the paws go where the body puts them: reaching out in a leap, braced for a
 * landing, hooked on a ledge with the hind ones kicking, on a wall it climbs, tucked under a loaf,
 * limp when the cat is picked up. Falling, they tell the fall: drawn in while it turns itself
 * over, reaching for the ground once it is the right way up, spread wide in a long fall, and
 * straight down to meet the ground as it comes.
 */
import { clamp, ease } from "../core/math";
import type { World } from "../world/world";
import { LONG_FALL, type Physique, type Rig, type Walker } from "./body";
import { groundBelow } from "./contact";

export interface Foot {
  x: number;
  y: number;
  /** A swing from one place to the next, from 0 to 1; 1 when it is not swinging. */
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  swing: number;
  /** Seconds a swing takes. */
  time: number;
  /** It is down on something. */
  planted: boolean;
  /** Lifted off where it is planted, px (kneading). */
  lift: number;
  /** Where its leg left the body a step ago: a paw off the ground travels with it. */
  jointX: number;
  jointY: number;
  /** Seconds its end of the body has had nothing to stand on. */
  loose: number;
}

/** The paws in order: front near, front far, hind near, hind far. */
export const FRONT_NEAR = 0;
export const HIND_NEAR = 2;

/** How far a leg reaches, in leg lengths. */
const REACH = 1.12;
/** Seconds an end of the body hangs before its paws start to paddle. */
const PADDLE_AFTER = 0.18;
/** How high a paw lifts in a step, body units. */
const STEP_LIFT = 2.6;
/** Falling, its legs brace for ground this near: seconds of fall away, plus this many leg lengths. */
const BRACE_SECONDS = 0.1;
const BRACE_LEGS = 1.4;
/** How its legs are held in the air: along its spine and towards its belly, in leg lengths. */
const LEAPING = { front: 0.8, hind: -0.75, down: 0.45 } as const;
const DROPPING = { front: 0.3, hind: -0.25, down: 0.85 } as const;
const TURNING = { front: 0.15, hind: -0.6, down: 0.4 } as const;
const REACHING = { front: 0.5, hind: -0.45, down: 0.85 } as const;
const SPREAD = { front: 1, hind: -0.95, down: 0.42 } as const;
const BRACED = { front: 0.3, hind: -0.15, down: 1.05 } as const;

/** How its legs are held this moment in the air. */
const airborne = (walker: Walker, world: World, body: Physique, bellyY: number) => {
  if (walker.fall <= 0) return walker.vy > 260 * Math.sqrt(body.scale) ? DROPPING : LEAPING;
  // Not the right way up yet: its front legs drawn in, its hind legs out, as it turns over.
  if (bellyY < 0.6) return TURNING;
  const { hip, chest } = walker.rig;
  const ahead = Math.max(0, walker.vy) * BRACE_SECONDS + body.leg * BRACE_LEGS;
  const ground =
    groundBelow(world, hip.x, hip.y, hip.y + ahead) ??
    groundBelow(world, chest.x, chest.y, chest.y + ahead);
  if (ground !== undefined) return BRACED;
  return walker.fall > LONG_FALL ? SPREAD : REACHING;
};

export const newFeet = (rig: Rig, body: Physique): Foot[] =>
  [rig.chest, rig.chest, rig.hip, rig.hip].map((part) => ({
    x: part.x,
    y: part.y + body.leg,
    fromX: part.x,
    fromY: part.y + body.leg,
    toX: part.x,
    toY: part.y + body.leg,
    swing: 1,
    time: 0.1,
    planted: false,
    lift: 0,
    jointX: part.x,
    jointY: part.y,
    loose: 0,
  }));

const joint = { x: 0, y: 0 };

/** Where a leg leaves the body: the shoulder or the hip, the far legs a little behind. */
export const jointOf = (
  walker: Walker,
  index: number,
  out: { x: number; y: number } = joint,
): { x: number; y: number } => {
  const { hip, chest } = walker.rig;
  const dx = chest.x - hip.x;
  const dy = chest.y - hip.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const side = walker.roll >= 0 ? 1 : -1;
  const front = index < HIND_NEAR;
  const part = front ? chest : hip;
  const along = (front ? 0.3 : -0.1) - (index % 2 === 1 ? 0.3 : 0);
  out.x = part.x + ux * part.radius * along - uy * side * part.radius * 0.4;
  out.y = part.y + uy * part.radius * along + ux * side * part.radius * 0.4;
  return out;
};

/** Moves a paw that is not on the ground towards where the body holds it. */
const hold = (foot: Foot, x: number, y: number, share: number): void => {
  // Just off the ground: it leaves where it was planted at once, not stretched behind the body.
  if (foot.planted || foot.swing < 1) share = 1;
  foot.x += (x - foot.x) * share;
  foot.y += (y - foot.y) * share;
  foot.swing = 1;
  foot.planted = false;
  foot.lift = 0;
};

/** One step of all four paws. */
export const stepFeet = (walker: Walker, world: World, body: Physique, dt: number): void => {
  const { rig, carriage, feet } = walker;
  const s = body.scale;
  const { hip, chest } = rig;
  const dx = chest.x - hip.x;
  const dy = chest.y - hip.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const side = walker.roll >= 0 ? 1 : -1;
  const bellyX = -uy * side;
  const bellyY = ux * side;
  const leg = body.leg;
  const quick = Math.min(1, 16 * dt);
  const air = walker.mode === "air" ? airborne(walker, world, body, bellyY) : LEAPING;

  for (let i = 0; i < feet.length; i++) {
    const foot = feet[i] as Foot;
    const front = i < HIND_NEAR;
    const far = i % 2 === 1;
    const from = jointOf(walker, i);
    const jx = from.x;
    const jy = from.y;
    if (!foot.planted && foot.swing >= 1) {
      // A paw off the ground travels with the body it hangs from.
      foot.x += jx - foot.jointX;
      foot.y += jy - foot.jointY;
    }
    foot.jointX = jx;
    foot.jointY = jy;

    if (walker.mode === "held") {
      // Limp: they hang straight down and trail behind a swing.
      hold(foot, jx + (far ? -1.5 : 0) * s, jy + leg * 0.85, Math.min(1, 9 * dt));
      continue;
    }
    if (walker.mode === "hang" && walker.anchor !== undefined) {
      if (front) {
        hold(
          foot,
          walker.anchor.x + walker.face * (far ? 0.5 : 2.5) * s,
          walker.anchor.y - s,
          quick,
        );
      } else {
        // Hind paws kick for a hold.
        const kick = walker.clock * 17 + (far ? Math.PI : 0);
        hold(
          foot,
          jx + bellyX * leg * 0.6 + Math.cos(kick) * leg * 0.3,
          jy + bellyY * leg * 0.6 + Math.sin(kick) * leg * 0.3,
          quick,
        );
      }
      continue;
    }
    if (walker.mode === "cling" && walker.anchor !== undefined) {
      // All four on the wall: the front pair over its chest, the hind pair under its hips, each
      // pair stepping in turn while it climbs or slides.
      const { anchor } = walker;
      const step = anchor.pull === 0 ? 0 : Math.sin(walker.clock * 18 + (far ? Math.PI : 0));
      if (front) hold(foot, anchor.x, anchor.y - (far ? 0 : 2.4) * s - step * 2.2 * s, quick);
      else hold(foot, anchor.x, jy + leg * (far ? 1 : 0.7) + step * 1.8 * s, quick);
      continue;
    }
    if (walker.mode === "air") {
      const along = front ? air.front : air.hind;
      // In a long fall its paws paddle the air a little.
      const paddle =
        air === SPREAD ? Math.sin(walker.clock * 11 + (far ? Math.PI : 0) + (front ? 0 : 1)) : 0;
      const spread = far ? -0.12 : 0;
      const x =
        jx + ux * leg * (along + spread + paddle * 0.08) + bellyX * leg * (air.down + paddle * 0.1);
      const y =
        jy + uy * leg * (along + spread + paddle * 0.08) + bellyY * leg * (air.down + paddle * 0.1);
      // Braced, its paws meet the ground and stop there: they do not reach into it.
      const floor = air === BRACED ? groundBelow(world, x, jy, y) : undefined;
      hold(foot, x, floor ?? y, floor === undefined ? quick : 1);
      continue;
    }

    // ——— On the ground ———
    const ground = front ? walker.chestGround : walker.hipGround;
    if (carriage.legs === "tuck" || (carriage.legs === "sit" && !front)) {
      // Folded under it: the front paws peek out of a loaf, the hind ones lie by the haunch.
      const out = carriage.legs === "tuck" ? (front ? 0.9 : 0.3) : 1.15;
      const part = front ? chest : hip;
      hold(
        foot,
        part.x + walker.face * part.radius * (out - (far ? 0.35 : 0)),
        ground ?? part.y + part.radius,
        quick,
      );
      foot.planted = ground !== undefined;
      continue;
    }

    foot.loose = ground === undefined ? foot.loose + dt : 0;
    if (ground === undefined) {
      // Its footing gone for an instant only (rough ground): the paw stays where it is.
      if (foot.loose < PADDLE_AFTER) continue;
      // That end hangs in a gap: its paws paddle for something to stand on.
      const kick = walker.clock * 15 + (far ? Math.PI : 0);
      hold(
        foot,
        jx + bellyX * leg * 0.7 + Math.cos(kick) * leg * 0.22,
        jy + bellyY * leg * 0.7 + Math.sin(kick) * leg * 0.22,
        quick,
      );
      continue;
    }

    if (foot.swing < 1) {
      foot.swing = Math.min(1, foot.swing + dt / foot.time);
      const t = ease(foot.swing);
      foot.x = foot.fromX + (foot.toX - foot.fromX) * t;
      foot.y =
        foot.fromY + (foot.toY - foot.fromY) * t - Math.sin(foot.swing * Math.PI) * STEP_LIFT * s;
      if (foot.swing >= 1) foot.planted = true;
      continue;
    }

    const speed = Math.abs(walker.vx);
    const stretch = carriage.legs === "stretch" && front ? leg * 0.75 : 0;
    // Under way its paws reach ahead of it; standing, they belong right under it.
    const walking = speed > 8;
    const home =
      jx + (walking ? walker.vx * 0.1 : 0) + walker.face * (stretch + (far ? -1.4 : 0.8) * s);
    const half = clamp(speed * 0.085, 1.6 * s, 5.4 * s);
    const away = Math.hypot(foot.x - jx, foot.y - jy);
    const partner = feet[i ^ 1] as Foot;
    // A leg stretched long (sitting up tall) is no reason to step: only a paw out of place is.
    const due =
      !foot.planted ||
      Math.abs(foot.x - home) > half ||
      away > leg * (walking ? REACH : REACH * 1.6);
    foot.lift =
      carriage.legs === "knead" && front
        ? Math.max(0, Math.sin(walker.clock * 7 + (far ? Math.PI : 0))) * 2.4 * s
        : 0;
    if (!due || (partner.swing < 1 && away < leg * REACH * 1.25)) continue;

    // The next place for it: a little ahead of home the way the body is going.
    const lead = walking ? Math.sign(walker.vx) * half * 0.85 : 0;
    const top = jy - body.stepUp * 0.4;
    const bottom = jy + leg * REACH * 1.6;
    let x = home + lead;
    let y = groundBelow(world, x, top, bottom);
    if (y === undefined) {
      x = home;
      y = groundBelow(world, x, top, bottom);
    }
    if (y === undefined) {
      // Nothing there to stand on: it stays under the body, at the height of the rest.
      if (Math.abs(foot.x - home) > 1 || Math.abs(foot.y - ground) > 1) {
        hold(foot, home, ground, quick);
      }
      foot.planted = false;
      continue;
    }
    // Already as good as there: it stays planted rather than shuffle on the spot.
    if (foot.planted && Math.abs(foot.x - x) < 1.5 * s && Math.abs(foot.y - y) < 1.5) continue;
    foot.fromX = foot.x;
    foot.fromY = foot.y;
    foot.toX = x;
    foot.toY = y;
    foot.swing = 0;
    foot.time = clamp((half * 1.1) / Math.max(speed, 60), 0.07, 0.2);
  }
};
