import { describe, expect, it } from "vitest";

import { seeded } from "../core/random";
import { STEP } from "../theater/scene";
import { FEATHER, MOUSE, TOYS, YARN } from "../toys/kinds";
import {
  asleep,
  defineToy,
  doze,
  launch,
  newToy,
  SLEEP_AFTER,
  stepToy,
  toyFits,
  toyResting,
  type Toy,
  type ToyKind,
} from "../toys/toy";
import type { World } from "../world/world";
import { recordingPen } from "./pen";
import { room, roomWith } from "./worlds";

const draw = () => undefined;

/** A plain kind for the physics tests: a 10px box with whatever else the test needs. */
const kindWith = (changes: Partial<ToyKind> = {}): ToyKind =>
  defineToy({ name: "box", width: 10, height: 10, draw, ...changes });

const toyAt = (kind: ToyKind, x: number, y: number): Toy => newToy("t", kind, "cast", x, y);

const run = (toy: Toy, world: World, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += STEP) {
    stepToy(toy, world, STEP);
    each?.();
  }
};

describe("defineToy", () => {
  it("fills in a plain toy that falls, bounces a little and slides to a stop", () => {
    expect(defineToy({ name: "plain", width: 8, height: 6, draw })).toMatchObject({
      bounce: 0.3,
      friction: 4,
      rolls: false,
      gravity: 1,
      drag: 0,
      linger: 0,
    });
  });
});

describe("newToy", () => {
  it("starts still and free, lasting for ever unless told, with the cat that made it", () => {
    const toy = newToy("k", YARN, "c", 5, 6, { owner: "cat-1" });
    expect(toy).toMatchObject({ x: 5, y: 6, vx: 0, vy: 0, mode: "free", age: 0, owner: "cat-1" });
    expect(toy.life).toBe(Infinity);
    expect(newToy("k", YARN, "c", 0, 0, { life: 3 }).life).toBe(3);
  });
});

describe("stepToy", () => {
  it("falls and comes to rest on the floor", () => {
    const toy = toyAt(kindWith(), 100, 0);
    run(toy, room(), 2);
    expect(toy.y + toy.height).toBeCloseTo(200, 1);
    expect(toyResting(room(), toy)).toBe(true);
    expect(toy.vy).toBe(0);
  });

  it("bounces a lively kind several times before it settles, and barely bounces a dull one", () => {
    const bounces = (bounce: number) => {
      const toy = toyAt(kindWith({ bounce }), 100, 0);
      let ups = 0;
      let rising = false;
      run(toy, room(), 4, () => {
        if (toy.vy < 0 && !rising) ups++;
        rising = toy.vy < 0;
      });
      return ups;
    };
    expect(bounces(0.6)).toBeGreaterThan(2);
    expect(bounces(0.05)).toBeLessThanOrEqual(1);
  });

  it("slides to a stop on the ground, sooner with more friction", () => {
    const slide = (friction: number) => {
      const toy = toyAt(kindWith({ friction }), 50, 190);
      toy.vx = 300;
      run(toy, room(2000), 3);
      return toy.x;
    };
    expect(slide(8)).toBeLessThan(slide(1));
  });

  it("turns with its speed as it rolls", () => {
    const ball = toyAt(kindWith({ rolls: true, friction: 0.5 }), 50, 190);
    ball.vx = 100;
    run(ball, room(2000), 0.5);
    expect(ball.turn).toBeCloseTo(ball.vx / 5, 0);
    expect(ball.angle).toBeGreaterThan(0);
  });

  it("bounces back off a wall", () => {
    const toy = toyAt(kindWith({ bounce: 0.5 }), 350, 190);
    toy.vx = 400;
    run(toy, room(), 0.3);
    expect(toy.vx).toBeLessThan(0);
  });

  it("drifts down slowly with drag and little gravity, as a feather does", () => {
    const feather = toyAt(FEATHER, 100, 0);
    const ball = toyAt(YARN, 200, 0);
    run(feather, room(400, 2000), 1);
    run(ball, room(400, 2000), 1);
    expect(feather.y).toBeLessThan(ball.y / 4);
  });

  it("stays where the pointer holds it", () => {
    const toy = toyAt(kindWith(), 100, 50);
    toy.mode = "held";
    run(toy, room(), 1);
    expect(toy.y).toBe(50);
  });

  it("never ends inside something solid, on any of a run of random pages", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const random = seeded(seed);
      const boxes = Array.from({ length: 6 }, () => ({
        x: Math.floor(random() * 360),
        y: 40 + Math.floor(random() * 140),
        width: 4 + Math.floor(random() * 80),
        height: 4 + Math.floor(random() * 30),
      }));
      const world = roomWith(boxes);
      for (const kind of TOYS) {
        const toy = toyAt(kind, 20 + random() * 300, 0);
        launch(toy, world, (random() - 0.5) * 1200, (random() - 0.5) * 1200);
        if (!toyFits(world, toy, toy.x, toy.y)) continue;
        for (let t = 0; t < 1.5; t += STEP) {
          stepToy(toy, world, STEP);
          expect(toyFits(world, toy, toy.x, toy.y)).toBe(true);
        }
      }
    }
  });
});

describe("sleeping toys", () => {
  it("sleep lying still, and wake when the ground under them goes", () => {
    const toy = toyAt(kindWith(), 100, 190);
    for (let t = 0; t < SLEEP_AFTER + 0.1; t += STEP) {
      stepToy(toy, room(), STEP);
      doze(toy, room(), STEP);
    }
    expect(asleep(toy)).toBe(true);
    const lower = room(400, 300);
    for (let t = 0; t < 0.5; t += STEP) doze(toy, lower, STEP);
    expect(asleep(toy)).toBe(false);
  });
});

describe("launch", () => {
  it("frees a held toy with a speed, facing the way it goes, out of anything solid", () => {
    const world = roomWith([{ x: 50, y: 100, width: 200, height: 100 }]);
    const toy = toyAt(kindWith(), 100, 120);
    toy.mode = "held";
    launch(toy, world, -120, -50);
    expect(toy.mode).toBe("free");
    expect([toy.vx, toy.vy, toy.face]).toEqual([-120, -50, -1]);
    expect(toyFits(world, toy, toy.x, toy.y)).toBe(true);
  });
});

describe("the toys", () => {
  it("are a ball of yarn, a mouse and a feather, each lingering when handled", () => {
    expect(TOYS.map((kind) => kind.name)).toEqual(["yarn", "mouse", "feather"]);
    for (const kind of TOYS) expect(kind.linger).toBeGreaterThan(0);
    expect(YARN.rolls).toBe(true);
    expect(MOUSE.rolls).toBe(false);
  });

  it("draw around their center, fading out at the end of their life, the pen left as found", () => {
    for (const kind of TOYS) {
      const fresh = recordingPen();
      kind.draw(fresh.pen, newToy("a", kind, "c", 0, 0));
      expect(fresh.depth()).toBe(0);
      expect(fresh.pen.globalAlpha).toBe(1);
      for (const point of fresh.points) expect(Math.hypot(point.x, point.y)).toBeLessThan(20);
      const fading = recordingPen();
      const old = newToy("a", kind, "c", 0, 0, { life: 1 });
      old.age = 0.9;
      kind.draw(fading.pen, old);
      expect(fading.pen.globalAlpha).toBeLessThan(0.2);
      expect(fading.calls.some((call) => call.name === "fill")).toBe(true);
    }
  });
});
