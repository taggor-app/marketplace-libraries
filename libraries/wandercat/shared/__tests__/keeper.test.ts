import { describe, expect, it, vi } from "vitest";

import { fits, moveTo, newWalker, stepWalker, STILL } from "../body/body";
import {
  COME_BACK_AFTER,
  entryPoint,
  keepInSight,
  LOOK_AGAIN_AFTER,
  newKeeper,
  outOfSight,
} from "../body/keeper";
import { seeded } from "../core/random";
import { STEP } from "../theater/scene";
import type { Rect } from "../core/shapes";
import { EMPTY, walled } from "../world/world";
import { AVERAGE_BODY as body, room, roomWith } from "./worlds";

// These tests live through minutes of simulated time: slow on a loaded machine.
vi.setConfig({ testTimeout: 30_000 });

const view: Rect = { x: 0, y: 1000, width: 400, height: 300 };

describe("outOfSight", () => {
  it("is in sight while any part of the body is in the view", () => {
    expect(outOfSight({ x: 100, y: 1100 }, body, view)).toBe(false);
    expect(outOfSight({ x: 100, y: 1000 - body.height + 1 }, body, view)).toBe(false);
    expect(outOfSight({ x: 100, y: 1000 - body.height - 1 }, body, view)).toBe(true);
    expect(outOfSight({ x: 100, y: 1301 }, body, view)).toBe(true);
    expect(outOfSight({ x: -body.width - 1, y: 1100 }, body, view)).toBe(true);
    expect(outOfSight({ x: 401, y: 1100 }, body, view)).toBe(true);
  });
});

describe("entryPoint", () => {
  it("drops in from just above the view, onto ground inside it", () => {
    const world = room(400, 1300);
    const entry = entryPoint(world, body, view, seeded(1));
    expect(entry).toBeDefined();
    expect(entry?.y).toBe(1000 - body.height - 1);
    expect(entry?.x).toBeGreaterThanOrEqual(8);
    expect((entry?.x ?? 0) + body.width).toBeLessThanOrEqual(392);
  });

  it("skips columns whose fall goes below the view", () => {
    // Only a ledge on the right holds a fall within the view; the left falls through to y = 5000.
    const world = roomWith([{ x: 300, y: 1200, width: 100, height: 10 }], 400, 5000);
    for (let seed = 0; seed < 20; seed++) {
      const entry = entryPoint(world, body, view, seeded(seed));
      if (entry !== undefined) expect(entry.x + body.width).toBeGreaterThan(300);
    }
  });

  it("starts lower when the space above the view is solid", () => {
    const world = roomWith([{ x: 0, y: 900, width: 400, height: 140 }], 400, 1300);
    const entry = entryPoint(world, body, view, seeded(1));
    expect(entry?.y).toBeGreaterThanOrEqual(1040);
    expect(fits(world, body, entry?.x ?? 0, entry?.y ?? 0)).toBe(true);
  });

  it("finds nothing in a view narrower than the body", () => {
    expect(
      entryPoint(room(), body, { x: 0, y: 0, width: 20, height: 100 }, seeded(1)),
    ).toBeUndefined();
  });
});

describe("keepInSight", () => {
  it("brings a character left above the view back after a moment", () => {
    const keeper = newKeeper();
    const walker = newWalker(100, 200, body);
    const world = walled(EMPTY, {
      left: view.x,
      right: view.x + view.width,
      bottom: view.y + view.height,
    });
    const random = seeded(3);
    let back = false;
    let waited = 0;
    while (!back && waited < 3) {
      back = keepInSight(keeper, walker, body, world, view, random, STEP);
      waited += STEP;
    }
    expect(back).toBe(true);
    expect(waited).toBeGreaterThanOrEqual(COME_BACK_AFTER);
    expect(waited).toBeLessThan(COME_BACK_AFTER + 0.05);
    expect(walker.mode).toBe("air");
    // It falls in and lands inside the view.
    for (let t = 0; t < 2; t += STEP) stepWalker(walker, STILL, world, body, STEP);
    expect(outOfSight(walker, body, view)).toBe(false);
    expect(walker.y + body.height).toBeCloseTo(1300, 0);
  });

  it("brings back one fallen below the view too", () => {
    const keeper = newKeeper();
    const walker = newWalker(100, 5000, body);
    let back = false;
    for (let t = 0; t < 2 && !back; t += STEP) {
      back = keepInSight(keeper, walker, body, room(400, 1300), view, seeded(4), STEP);
    }
    expect(back).toBe(true);
    expect(walker.y).toBeLessThan(1300);
  });

  it("leaves a character in sight alone, and forgets a short absence", () => {
    const keeper = newKeeper();
    const walker = newWalker(100, 200, body);
    for (let t = 0; t < COME_BACK_AFTER / 2; t += STEP) {
      keepInSight(keeper, walker, body, room(), view, seeded(1), STEP);
    }
    moveTo(walker, 100, 1100);
    keepInSight(keeper, walker, body, room(), view, seeded(1), STEP);
    expect(keeper.hidden).toBe(0);
    expect(walker.y).toBe(1100);
  });

  it("with nowhere to land in view, looks again only every so often", () => {
    const keeper = newKeeper();
    const walker = newWalker(100, 5000, body);
    // No floor in sight: nothing to come back to.
    const bottomless = roomWith([], 400, 5200);
    let tries = 0;
    const counting = () => {
      tries++;
      return 0.5;
    };
    for (let t = 0; t < COME_BACK_AFTER + LOOK_AGAIN_AFTER * 2.5; t += STEP) {
      keepInSight(keeper, walker, body, bottomless, view, counting, STEP);
    }
    // A search draws a number per try; three searches in all, not one every step.
    expect(tries).toBeGreaterThan(0);
    expect(tries).toBeLessThanOrEqual(3 * 32);
    expect(walker.y).toBe(5000);
  });

  it("never moves a character the pointer holds", () => {
    const keeper = newKeeper();
    const walker = newWalker(100, -500, body);
    walker.mode = "held";
    for (let t = 0; t < 3; t += STEP)
      keepInSight(keeper, walker, body, room(), view, seeded(1), STEP);
    expect(walker.y).toBe(-500);
  });

  it("comes back whole: every part of it in the same place of its box", () => {
    const keeper = newKeeper();
    const walker = newWalker(100, 200, body);
    const before = walker.rig.head.x - walker.x;
    for (let t = 0; t < 2; t += STEP) {
      keepInSight(keeper, walker, body, room(400, 1300), view, seeded(5), STEP);
    }
    expect(walker.y).toBeGreaterThan(900);
    expect(walker.rig.head.x - walker.x).toBeCloseTo(before, 5);
    expect(walker.rig.head.y).toBeGreaterThan(900);
  });
});
