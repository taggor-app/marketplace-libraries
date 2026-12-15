import { describe, expect, it } from "vitest";

import { carry, STANDING, stepWalker, STILL, type Carriage, type Walker } from "../body/body";
import {
  letGo,
  movePointer,
  newTrail,
  pickUp,
  pointerVelocity,
  stepHold,
  throwVelocity,
  type Hold,
} from "../body/grab";
import { STEP } from "../theater/scene";
import { AVERAGE_BODY as body, room, roomWith, simulate, standingAt } from "./worlds";

/** Limp, as a cat is in the hand. */
const LIMP: Carriage = { ...STANDING, tone: 0.1 };

/** A cat standing on the floor, at rest. */
const standing = (): Walker => {
  const walker = standingAt(100);
  simulate(walker, room(), 1);
  return walker;
};

/** Holds it for `seconds`, the pointer where `at` says. */
const carryAbout = (
  walker: Walker,
  hold: Hold,
  seconds: number,
  at: (t: number) => { x: number; y: number },
  from = 0,
) => {
  for (let t = 0; t < seconds; t += STEP) {
    const place = at(t);
    movePointer(hold, place.x, place.y, from + t);
    stepHold(hold, walker, STEP);
    carry(walker, LIMP, STEP);
    stepWalker(walker, STILL, room(), body, STEP);
  }
};

describe("picking a cat up", () => {
  it("holds it by the part nearest the pointer, without a jolt", () => {
    const walker = standing();
    const { head, hip } = walker.rig;
    const byHead = pickUp(walker, head.x + 1, head.y - 1, 0);
    expect(byHead.part).toBe(head);
    expect(walker.mode).toBe("held");
    expect(walker.pin?.x).toBe(head.x);
    expect(walker.resting).toBe(false);

    const other = standing();
    expect(pickUp(other, other.rig.hip.x - 2, other.rig.hip.y, 0).part).toBe(other.rig.hip);
    expect(hip).not.toBe(other.rig.hip);
  });

  it("hangs limp from the pointer: held by the scruff, the rest of it below", () => {
    const walker = standing();
    const { head, chest, hip } = walker.rig;
    const hold = pickUp(walker, head.x, head.y, 0);
    carryAbout(walker, hold, 2, () => ({ x: 200, y: 60 }));
    expect(head.x).toBeCloseTo(200, 0);
    expect(head.y).toBeCloseTo(60, 0);
    expect(chest.y).toBeGreaterThan(head.y);
    expect(hip.y).toBeGreaterThan(chest.y + 8);
    // It stays in one piece: its head never further from its chest than its neck stretches.
    expect(Math.hypot(head.x - chest.x, head.y - chest.y)).toBeLessThan(body.neck * 1.3);
    for (const foot of walker.feet) expect(foot.planted).toBe(false);
  });

  it("held by the rump, its front hangs down", () => {
    const walker = standing();
    const { hip, chest } = walker.rig;
    const hold = pickUp(walker, hip.x, hip.y, 0);
    carryAbout(walker, hold, 2, () => ({ x: 200, y: 60 }));
    expect(chest.y).toBeGreaterThan(hip.y + 8);
  });

  it("swings behind a pointer that moves, and settles under one that stops", () => {
    const walker = standing();
    const { head, hip } = walker.rig;
    const hold = pickUp(walker, head.x, head.y, 0);
    carryAbout(walker, hold, 1.5, () => ({ x: 100, y: 60 }));
    carryAbout(walker, hold, 0.4, (t) => ({ x: 100 + t * 500, y: 60 }), 1.5);
    expect(hip.x).toBeLessThan(head.x - 6);
    carryAbout(walker, hold, 3, () => ({ x: 300, y: 60 }), 1.9);
    expect(Math.abs(hip.x - head.x)).toBeLessThan(6);
    expect(Math.abs(hip.vx) + Math.abs(hip.vy)).toBeLessThan(25);
  });
});

describe("the pointer's trail", () => {
  it("measures the pointer over its recent trail, and forgets old positions", () => {
    const trail = newTrail(0, 0, 0);
    expect(pointerVelocity(trail)).toEqual({ vx: 0, vy: 0 });
    movePointer(trail, 10, 0, 0.05);
    movePointer(trail, 30, -10, 0.1);
    expect(pointerVelocity(trail).vx).toBeCloseTo(300);
    expect(pointerVelocity(trail).vy).toBeCloseTo(-100);
    movePointer(trail, 30, -10, 1);
    movePointer(trail, 30, -10, 1.05);
    expect(pointerVelocity(trail)).toEqual({ vx: 0, vy: 0 });
    expect(trail.trail.length).toBeLessThanOrEqual(3);
  });

  it("caps a wild throw", () => {
    const trail = newTrail(0, 0, 0);
    movePointer(trail, 3000, 0, 0.05);
    const { vx, vy } = throwVelocity(trail);
    expect(Math.hypot(vx, vy)).toBeCloseTo(1600);
  });
});

describe("letting go", () => {
  it("throws it with the pointer's speed, and it lands on its feet", () => {
    const walker = standing();
    const { head } = walker.rig;
    const hold = pickUp(walker, head.x, head.y, 0);
    carryAbout(walker, hold, 1, () => ({ x: 100, y: 80 }));
    carryAbout(walker, hold, 0.1, (t) => ({ x: 100 + t * 900, y: 80 - t * 600 }), 1);
    letGo(hold, walker, body, room());
    expect(walker.mode).toBe("air");
    expect(walker.pin).toBeUndefined();
    expect(walker.vx).toBeGreaterThan(600);
    expect(walker.vy).toBeLessThan(-300);
    simulate(walker, room(), 3);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(200);
    expect(walker.chestGround).toBe(200);
    expect(Math.abs(walker.rig.hip.y - walker.rig.chest.y)).toBeLessThan(1.5);
  });

  it("let go inside something solid, it comes out on top of it", () => {
    const walker = standing();
    const { middle } = walker.rig;
    const hold = pickUp(walker, middle.x, middle.y, 0);
    carryAbout(walker, hold, 0.5, () => ({ x: 250, y: 170 }));
    const box = roomWith([{ x: 180, y: 120, width: 140, height: 80 }]);
    letGo(hold, walker, body, box);
    simulate(walker, box, 2);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(120);
  });
});
