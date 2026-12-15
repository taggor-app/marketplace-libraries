import { describe, expect, it, vi } from "vitest";

import { beginCat, newCatMind, pet, thinkCat, type CatActivity } from "../cat/mind";
import { catBody } from "../cat/cat";
import { newWalker } from "../body/body";
import { seeded } from "../core/random";
import { Scene, STEP } from "../theater/scene";
import { MOUSE } from "../toys/kinds";
import { Grid, walled, type World } from "../world/world";
import { room, roomWith } from "./worlds";

// These tests live through minutes of simulated time: slow on a loaded machine.
vi.setConfig({ testTimeout: 30_000 });

const view = { x: 0, y: 0, width: 600, height: 200 };

/** Rough ground, like a line of text: blocks of uneven widths and heights with cracks between. */
const roughGround = (): World => {
  const random = seeded(5);
  const grid = Grid.covering({ x: 0, y: 0, width: 600, height: 200 }, 2);
  let x = 0;
  while (x < 600) {
    const width = 6 + Math.floor(random() * 14);
    const height = 30 + Math.floor(random() * 5) * 2;
    grid.paint({ bounds: { x, y: 200 - height, width, height }, contains: () => true });
    x += width + 2 + Math.floor(random() * 3) * 2;
  }
  return walled(grid, { left: 0, right: 600, bottom: 200 });
};

describe("a cat that is not going anywhere", () => {
  const world = roughGround();

  /**
   * How far the parts of a cat travel in four seconds of doing `activity` on rough ground, at the
   * worst of several places: its body, its paws and its tail, and how far its hips end from where
   * they began.
   */
  const fidget = (activity: CatActivity) => {
    const worst = { body: 0, paws: 0, tail: 0, drift: 0, resting: true };
    for (let place = 0; place < 8; place++) {
      const scene = new Scene(seeded(place + 1));
      const cat = scene.addCat({ cast: "c", scale: 1.3, x: 40 + place * 62, y: 120 });
      const keep = () => {
        if (activity === "purr") pet(cat.mind, 5);
        else if (cat.mind.activity !== activity) beginCat(cat.mind, activity, 99);
        cat.mind.left = 99;
      };
      for (let t = 0; t < 2; t += STEP) {
        beginCat(cat.mind, "sit", 99);
        scene.advance(STEP, world, view);
      }
      for (let t = 0; t < 2.5; t += STEP) {
        keep();
        scene.advance(STEP, world, view);
      }
      const { rig, feet } = cat.walker;
      const places = () => [
        rig.parts.map((part) => ({ x: part.x, y: part.y })),
        feet.map((foot) => ({ x: foot.x, y: foot.y })),
        rig.tail.map((part) => ({ x: part.x, y: part.y })),
      ];
      const start = rig.hip.x;
      let last = places();
      const path = [0, 0, 0];
      for (let t = 0; t < 4; t += STEP) {
        keep();
        scene.advance(STEP, world, view);
        const now = places();
        now.forEach((group, g) =>
          group.forEach((point, i) => {
            const was = last[g]?.[i] ?? point;
            path[g] = (path[g] ?? 0) + Math.hypot(point.x - was.x, point.y - was.y);
          }),
        );
        last = now;
      }
      worst.body = Math.max(worst.body, path[0] ?? 0);
      worst.paws = Math.max(worst.paws, path[1] ?? 0);
      worst.tail = Math.max(worst.tail, path[2] ?? 0);
      worst.drift = Math.max(worst.drift, Math.abs(rig.hip.x - start));
      worst.resting &&= cat.walker.resting;
    }
    return worst;
  };

  it.each(["sit", "watch", "groom", "purr", "loaf", "sleep"] as const)(
    "in a %s, on rough ground, nothing of it trembles or creeps: only its tail sways",
    (activity) => {
      const { body, paws, tail, drift, resting } = fidget(activity);
      expect(body).toBeLessThan(1);
      expect(paws).toBeLessThan(1);
      expect(drift).toBeLessThan(0.5);
      expect(resting).toBe(true);
      // Its five parts sway slowly; they do not twitch.
      expect(tail).toBeLessThan(120);
    },
  );
});

describe("sleep", () => {
  it("does not come to a cat just arrived or just woken, and does come in time", () => {
    const body = catBody(1);
    /** Seconds into its day that a cat first sleeps. */
    const firstNap = (seed: number) => {
      const mind = newCatMind();
      const walker = newWalker(100, 200 - body.height, body);
      walker.mode = "ground";
      walker.hipGround = 200;
      walker.chestGround = 200;
      const random = seeded(seed);
      for (let t = 0; t < 900; t += STEP * 4) {
        thinkCat(mind, { walker, body, world: room(), view, random }, STEP * 4);
        if (mind.activity === "sleep") return t;
      }
      return Infinity;
    };
    const naps = Array.from({ length: 12 }, (_, seed) => firstNap(seed + 1));
    expect(Math.min(...naps)).toBeGreaterThan(50);
    expect(naps.filter((at) => at < 900).length).toBeGreaterThan(8);
  });
});

describe("a toy out of reach", () => {
  it("is not batted about from a floor above it: the cat watches it a moment and lets it be", () => {
    // A cat on a shelf, its toy on the floor right under it.
    const shelf = roomWith([{ x: 100, y: 100, width: 200, height: 10 }], 400, 200);
    const scene = new Scene(seeded(3));
    const cat = scene.addCat({ cast: "c", x: 180, y: 60 });
    const toy = scene.addToy(MOUSE, 190, 180, { cast: "c" });
    const wide = { x: 0, y: 0, width: 400, height: 200 };
    for (let t = 0; t < 1.5; t += STEP) scene.advance(STEP, shelf, wide);
    const lay = { x: toy.x, y: toy.y };
    beginCat(cat.mind, "play", 20);
    cat.toy = toy.key;
    for (let t = 0; t < 4; t += STEP) scene.advance(STEP, shelf, wide);
    // It never moved: no paw up there reached it.
    expect(toy.x).toBe(lay.x);
    expect(toy.y).toBe(lay.y);
    // If it plays at all by now, it is with another toy it pulled out up there.
    expect(cat.toy).not.toBe(toy.key);
  });
});
