import { describe, expect, it, vi } from "vitest";

import { outOfSight } from "../body/keeper";
import { coatOf } from "../cat/coats";
import { beginCat } from "../cat/mind";
import { centerX } from "../core/math";
import { seeded } from "../core/random";
import type { Rect } from "../core/shapes";
import { paint } from "../theater/painter";
import { EXIT_SECONDS, Scene, STEP } from "../theater/scene";
import { YARN } from "../toys/kinds";
import { EMPTY, walled, type World } from "../world/world";
import { recordingPen } from "./pen";
import { room } from "./worlds";

// These tests live through minutes of simulated time: slow on a loaded machine.
vi.setConfig({ testTimeout: 30_000 });

const CAST = "cast-1";
const view: Rect = { x: 0, y: 0, width: 400, height: 200 };
/** A floor far wider than the view: only the sides of the window hold a cat in. */
const plain = (): World => walled(EMPTY, { left: -2000, right: 3000, bottom: 200 });

const run = (scene: Scene, world: World, seconds: number, seen: Rect = view, each?: () => void) => {
  for (let t = 0; t < seconds; t += STEP) {
    scene.advance(STEP, world, seen);
    each?.();
  }
};

describe("the sides of the window", () => {
  it("hold the cats in: none walks out of view on a page wider than the window", () => {
    const scene = new Scene(seeded(7));
    const cats = [60, 200, 340].map((x) => scene.addCat({ cast: CAST, x, y: 160 }));
    for (const cat of cats) {
      beginCat(cat.mind, "zoom", 30);
      cat.mind.dir = 1;
    }
    let most = 0;
    let least = 400;
    run(scene, plain(), 30, view, () => {
      for (const cat of cats) {
        if (cat.walker.mode === "held") continue;
        most = Math.max(most, cat.box.x + cat.box.width);
        least = Math.min(least, cat.box.x);
      }
    });
    expect(most).toBeLessThan(402);
    expect(least).toBeGreaterThan(-2);
  });

  it("leave the toys alone: a toy thrown past the side of the window goes on", () => {
    const scene = new Scene(seeded(7));
    const toy = scene.addToy(YARN, 380, 150, { cast: CAST });
    run(scene, plain(), 0.2);
    toy.vx = 600;
    toy.vy = -200;
    run(scene, plain(), 1);
    expect(toy.x).toBeGreaterThan(420);
  });

  it("follow the view: a cat left outside by a sideways scroll or a narrower window comes back in", () => {
    const scene = new Scene(seeded(7));
    const cat = scene.addCat({ cast: CAST, x: 330, y: 160 });
    scene.calm = true;
    run(scene, plain(), 2);
    expect(cat.walker.resting).toBe(true);
    // The window is now half as wide: where the cat lies is past its right side.
    const narrow: Rect = { x: 0, y: 0, width: 200, height: 200 };
    run(scene, plain(), 3, narrow);
    expect(outOfSight(cat.walker, cat.body, narrow)).toBe(false);
    expect(cat.box.x + cat.box.width).toBeLessThan(202);
    expect(cat.walker.mode).toBe("ground");
    // Scrolled sideways: the same.
    const across: Rect = { x: 600, y: 0, width: 400, height: 200 };
    run(scene, plain(), 3, across);
    expect(cat.box.x).toBeGreaterThan(598);
    expect(cat.box.x + cat.box.width).toBeLessThan(1002);
  });

  it("are something to climb: a cat by the side of the window takes to it sooner or later", () => {
    const scene = new Scene(seeded(11));
    const cat = scene.addCat({ cast: CAST, x: 340, y: 160, temper: "playful" });
    const tall: Rect = { x: 0, y: 0, width: 400, height: 600 };
    const floor = walled(EMPTY, { left: -2000, right: 3000, bottom: 600 });
    let clung = 0;
    let total = 0;
    let highest = Infinity;
    run(scene, floor, 240, tall, () => {
      total += STEP;
      if (cat.walker.mode !== "cling") return;
      clung += STEP;
      highest = Math.min(highest, cat.walker.rig.hip.y);
      // On the window's side, not anywhere else.
      const x = cat.walker.anchor?.x ?? 0;
      expect(x < 2 || x > 398).toBe(true);
    });
    expect(clung).toBeGreaterThan(2);
    expect(600 - highest).toBeGreaterThan(60);
    // Now and then: most of its day it is doing something else.
    expect(clung / total).toBeLessThan(0.2);
  });
});

describe("sent off the page", () => {
  const staged = (seed = 3) => {
    const scene = new Scene(seeded(seed));
    const left = scene.addCat({ cast: CAST, x: 120, y: 160 });
    const right = scene.addCat({ cast: CAST, x: 300, y: 160 });
    const other = scene.addCat({ cast: "other", x: 200, y: 160 });
    run(scene, room(), 1);
    return { scene, left, right, other };
  };

  it("each cat runs for the nearer side of the screen, fades in its last leap, and is gone", () => {
    const { scene, left, right, other } = staged();
    const toy = scene.addToy(YARN, 200, 150, { cast: CAST });
    run(scene, room(), 0.5);
    scene.dismiss(CAST);
    expect(left.mind.activity).toBe("leave");
    expect(left.mind.dir).toBe(-1);
    expect(right.mind.dir).toBe(1);
    expect(other.leaving).toBeUndefined();
    // On its way it cannot be picked up or stroked into staying.
    expect(scene.hitTest(centerX(left.box), left.box.y + 4)).toBeUndefined();
    expect(scene.grab(centerX(left.box), left.box.y + 4, 0)).toBe(false);

    const from = centerX(left.box);
    let faded = false;
    let fullUntilExit = true;
    run(scene, room(), 4, view, () => {
      if (left.exit === undefined && left.alpha < 1) fullUntilExit = false;
      if (left.exit !== undefined && left.alpha < 0.5) faded = true;
    });
    // It ran well towards the side before it leapt, and only then faded.
    expect(fullUntilExit).toBe(true);
    expect(faded).toBe(true);
    expect(left.exit).toBeGreaterThanOrEqual(EXIT_SECONDS);
    expect(left.alpha).toBe(0);
    expect(centerX(left.box)).toBeLessThan(from - 60);
    // Nothing of that component is left; the other's cat is as it was.
    expect(scene.cats).toEqual([other]);
    expect(scene.toys).not.toContain(toy);
    expect(scene.staged(CAST)).toBe(false);
    expect(scene.staged("other")).toBe(true);
    expect(other.alpha).toBe(1);
  });

  it("takes no longer than a few seconds, wherever the cat is: asleep, in the hand, in a pit", () => {
    const { scene, left, right } = staged();
    beginCat(left.mind, "sleep", Infinity);
    run(scene, room(), 2);
    scene.grab(centerX(right.box), right.box.y + 4, 0);
    scene.drag(centerX(right.box), 60, 0.2);
    run(scene, room(), 0.3);
    expect(right.walker.mode).toBe("held");
    scene.dismiss(CAST);
    expect(scene.holding).toBe(false);
    expect(right.walker.mode).toBe("air");
    run(scene, room(), 5);
    expect(scene.staged(CAST)).toBe(false);

    // In a pit it cannot run out of: it leaps from where it is.
    const pit = walled(EMPTY, { left: 180, right: 230, bottom: 200 });
    const stuck = new Scene(seeded(3));
    const cat = stuck.addCat({ cast: CAST, x: 190, y: 160 });
    run(stuck, pit, 1);
    stuck.dismiss(CAST);
    let gone: number | undefined;
    let t = 0;
    run(stuck, pit, 5, view, () => {
      t += STEP;
      if (gone === undefined && !stuck.cats.includes(cat)) gone = t;
    });
    expect(gone).toBeLessThan(2.5);
  });

  it("called back before its last leap, it stays; after it, there is no one to call", () => {
    const { scene, left, right } = staged();
    scene.dismiss(CAST);
    run(scene, room(), 0.2);
    expect(scene.recall(CAST)).toBe(true);
    expect(left.leaving).toBeUndefined();
    expect(left.mind.activity).not.toBe("leave");
    run(scene, room(), 5);
    expect(scene.cats).toContain(left);
    expect(scene.cats).toContain(right);
    expect(left.alpha).toBe(1);
    expect(scene.hitTest(centerX(left.box), left.box.y + 4)).toBeDefined();

    scene.dismiss(CAST);
    run(scene, room(), 5);
    expect(scene.recall(CAST)).toBe(false);
    expect(scene.staged(CAST)).toBe(false);
  });

  it("off and on again and again leaves one cat, whole", () => {
    const scene = new Scene(seeded(5));
    let cat = scene.addCat({ cast: CAST, x: 200, y: 160 });
    run(scene, room(), 1);
    for (let turn = 0; turn < 12; turn++) {
      scene.dismiss(CAST);
      run(scene, room(), 0.05 + turn * 0.13);
      if (!scene.recall(CAST)) cat = scene.addCat({ cast: CAST, x: 200, y: 160, arrives: true });
      run(scene, room(), 0.1 + (turn % 3) * 0.4);
    }
    run(scene, room(), 3);
    const mine = scene.cats.filter((one) => one.cast === CAST);
    expect(mine).toEqual([cat]);
    expect(cat.alpha).toBe(1);
    expect(cat.leaving).toBeUndefined();
    expect(cat.exit).toBeUndefined();
    expect(cat.walker.mode).toBe("ground");
    expect(Number.isFinite(cat.walker.x + cat.walker.y)).toBe(true);
    expect(outOfSight(cat.walker, cat.body, view)).toBe(false);
  });

  it("under reduced motion it does not run: it fades where it is", () => {
    const { scene, left } = staged();
    scene.calm = true;
    run(scene, room(), 1);
    const from = centerX(left.box);
    scene.dismiss(CAST);
    let moved = 0;
    run(scene, room(), 1, view, () => {
      moved = Math.max(moved, Math.abs(centerX(left.box) - from));
    });
    expect(moved).toBeLessThan(3);
    expect(scene.staged(CAST)).toBe(false);
  });

  it("is drawn as see-through as it is on its way out", () => {
    const { scene, left } = staged();
    scene.removeCast("other");
    scene.dismiss(CAST);
    const alphas = new Set<number>();
    run(scene, room(), 4, view, () => {
      if (left.exit === undefined || left.alpha <= 0 || left.alpha > 0.6) return;
      const recording = recordingPen();
      const pen = recording.pen as { globalAlpha: number };
      let alpha = 1;
      Object.defineProperty(pen, "globalAlpha", {
        get: () => alpha,
        set: (value: number) => {
          alpha = value;
          alphas.add(Math.round(value * 100) / 100);
        },
      });
      paint(recording.pen, 400, 200, scene, {
        view: { x: 0, y: 0, width: 4000, height: 4000 },
        origin: { x: -1000, y: -1000 },
        ratio: 1,
        time: 0,
        ground: undefined,
      });
    });
    expect(alphas.size).toBeGreaterThan(2);
    for (const alpha of alphas) expect(alpha).toBeLessThanOrEqual(0.6);
  });
});

describe("coming on", () => {
  it("a cat that comes back drops in from the top of the screen, fading in, and lands", () => {
    const scene = new Scene(seeded(3));
    const cat = scene.addCat({ cast: CAST, x: 200, y: 160, arrives: true });
    expect(cat.alpha).toBe(0);
    scene.advance(STEP, room(), view);
    expect(cat.walker.y + cat.body.height).toBeLessThanOrEqual(0);
    expect(cat.alpha).toBeGreaterThan(0);
    expect(cat.alpha).toBeLessThan(0.1);
    run(scene, room(), 0.4);
    expect(cat.alpha).toBe(1);
    run(scene, room(), 2);
    expect(cat.walker.mode).toBe("ground");
    expect(cat.walker.hipGround).toBe(200);
    // One that comes on for the first time starts where it is put, solid at once.
    const first = scene.addCat({ cast: CAST, x: 100, y: 160 });
    scene.advance(STEP, room(), view);
    expect(first.alpha).toBe(1);
    expect(first.walker.y).toBeGreaterThan(100);
  });
});

describe("a component's colors", () => {
  it("dye its cats' coats, and no other's; taken away, the coat is as it was", () => {
    const scene = new Scene(seeded(3));
    const mine = scene.addCat({ cast: CAST, x: 100, y: 160, coat: "silver" });
    const other = scene.addCat({ cast: "other", x: 200, y: 160, coat: "silver" });
    scene.dye(CAST, { fur: [37, 99, 235, 1] });
    expect(mine.coat.fur).toBe("#2563eb");
    expect(mine.coat.name).toBe("silver");
    expect(other.coat).toBe(coatOf("silver"));
    scene.dye(CAST, { fur: [225, 29, 72, 1], marks: [17, 24, 39, 1] });
    expect(mine.coat.fur).toBe("#e11d48");
    expect(mine.coat.marks).toBe("#111827");
    scene.dye(CAST, {});
    expect(mine.coat).toBe(coatOf("silver"));
  });
});
