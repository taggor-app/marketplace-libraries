import { describe, expect, it, vi } from "vitest";

import {
  LONG_FALL,
  moveTo,
  newWalker,
  STANDING,
  STILL,
  type Carriage,
  type Walker,
} from "../body/body";
import { FRONT_NEAR, HIND_NEAR, jointOf } from "../body/gait";
import { letGo, movePointer, pickUp } from "../body/grab";
import { drawCat } from "../cat/figure";
import { beginCat, newCatMind, thinkCat } from "../cat/mind";
import { carriageOf, catPoseOf } from "../cat/pose";
import { coatOf } from "../cat/coats";
import { seeded } from "../core/random";
import { STEP } from "../theater/scene";
import { recordingPen } from "./pen";
import {
  AVERAGE_BODY as body,
  jumpThen,
  right,
  room,
  roomWith,
  simulate,
  standingAt,
} from "./worlds";

// These tests live through minutes of simulated time: slow on a loaded machine.
vi.setConfig({ testTimeout: 30_000 });

/** A cat with nothing on its mind but standing where it is. */
const mind = newCatMind();
beginCat(mind, "stroll", Infinity);

/** A room whose floor is `deep` pixels down. */
const pit = (deep = 900) => room(400, deep);

/** Simulates in the stance its pose asks for, as on stage. */
const fallFor = (walker: Walker, seconds: number, world = pit(), each?: (t: number) => void) => {
  for (let t = 0; t < seconds; t += STEP) {
    simulate(walker, world, STEP, undefined, body, undefined, carriageOf(walker, mind));
    each?.(t);
  }
};

/** Tips a body in the air nose down (a quarter turn about its middle), where it is. */
const tip = (walker: Walker) => {
  const { hip, chest } = walker.rig;
  const cx = (hip.x + chest.x) / 2;
  const cy = (hip.y + chest.y) / 2;
  for (const part of [...walker.rig.parts, ...walker.rig.tail]) {
    const dx = part.x - cx;
    const dy = part.y - cy;
    part.x = cx - dy;
    part.y = cy + dx;
    part.px = part.x;
    part.py = part.y;
  }
};

const tilt = (walker: Walker) =>
  Math.atan2(
    walker.rig.chest.y - walker.rig.hip.y,
    (walker.rig.chest.x - walker.rig.hip.x) * walker.face,
  );

describe("falling is not jumping", () => {
  it("dropped, it falls; jumped, it leaps, until it is well below where it took off", () => {
    const dropped = newWalker(100, 100, body);
    fallFor(dropped, 0.2);
    expect(dropped.mode).toBe("air");
    expect(dropped.fall).toBeCloseTo(0.2, 1);
    expect(dropped.leapt).toBeUndefined();

    const jumped = standingAt(100, body, 900);
    simulate(jumped, pit(), 0.3, jumpThen());
    expect(jumped.mode).toBe("air");
    expect(jumped.fall).toBe(0);
    expect(jumped.leapt).toBeDefined();
    simulate(jumped, pit(), 2);
    expect(jumped.mode).toBe("ground");
    expect(jumped.leapt).toBeUndefined();
    expect(jumped.fall).toBe(0);

    // A jump off a high ledge: a leap at first, a fall once it has dropped past the ledge.
    const high = roomWith([{ x: 0, y: 300, width: 200, height: 20 }], 400, 900);
    const off = standingAt(150, body, 300);
    simulate(off, high, 0.3, jumpThen(right, 1));
    expect(off.fall).toBe(0);
    let fell = 0;
    simulate(
      off,
      high,
      0.9,
      () => right,
      body,
      () => {
        if (off.mode === "air") fell = Math.max(fell, off.fall);
      },
    );
    expect(fell).toBeGreaterThan(0.1);
  });

  it("walking off a ledge and let go by the pointer are falls too", () => {
    const high = roomWith([{ x: 0, y: 300, width: 200, height: 20 }], 400, 900);
    const walked = standingAt(150, body, 300);
    let fell = 0;
    simulate(
      walked,
      high,
      2,
      () => right,
      body,
      () => {
        if (walked.mode === "air") fell = Math.max(fell, walked.fall);
      },
    );
    expect(fell).toBeGreaterThan(LONG_FALL);

    const held = newWalker(100, 300, body);
    moveTo(held, 100, 300);
    const hold = pickUp(held, held.rig.chest.x, held.rig.chest.y, 0);
    movePointer(hold, held.rig.chest.x, held.rig.chest.y, 1);
    letGo(hold, held, body, pit());
    fallFor(held, 0.15);
    expect(held.fall).toBeGreaterThan(0.1);
    expect(held.leapt).toBeUndefined();
  });
});

describe("the fall", () => {
  it("nose down, it twists round: its front first, its hind end after, staying where it is", () => {
    const walker = newWalker(180, 100, body);
    moveTo(walker, 180, 100);
    tip(walker);
    const from = (walker.rig.hip.x + walker.rig.chest.x) / 2;
    let led = false;
    let spun = 0;
    fallFor(walker, 0.45, pit(), () => {
      const { hip, middle, chest } = walker.rig;
      // How far each half of it is from level: the front half is nearer first.
      const front = Math.abs(Math.atan2(chest.y - middle.y, (chest.x - middle.x) * walker.face));
      const hind = Math.abs(Math.atan2(middle.y - hip.y, (middle.x - hip.x) * walker.face));
      if (hind - front > 0.08) led = true;
      spun = Math.max(spun, Math.abs(walker.spin));
    });
    expect(led).toBe(true);
    expect(spun).toBeGreaterThan(4);
    // The right way up again, where it was: the twist did not carry it sideways.
    expect(Math.abs(tilt(walker))).toBeLessThan(0.15);
    expect(walker.spin).toBeCloseTo(0, 0);
    expect(Math.abs((walker.rig.hip.x + walker.rig.chest.x) / 2 - from)).toBeLessThan(10);
    // And onto its feet it comes.
    fallFor(walker, 1.5);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(900);
    expect(walker.chestGround).toBe(900);
    expect(walker.roll).toBeGreaterThan(0.9);
  });

  it("knows how fast it is turning, which is what its tail swings against", () => {
    const turning = newWalker(180, 100, body);
    moveTo(turning, 180, 100);
    tip(turning);
    const steady = newWalker(180, 100, body);
    moveTo(steady, 180, 100);
    let fastest = 0;
    fallFor(turning, 0.3, pit(), () => {
      fastest = Math.min(fastest, turning.spin);
    });
    let stray = 0;
    fallFor(steady, 0.3, pit(), () => {
      stray = Math.max(stray, Math.abs(steady.spin));
    });
    // Nose down and facing right, it turns its nose up: anticlockwise on the screen.
    expect(fastest).toBeLessThan(-4);
    expect(stray).toBeLessThan(0.5);
    // The turn over, so is the swing.
    fallFor(turning, 0.3);
    expect(Math.abs(turning.spin)).toBeLessThan(0.5);
  });

  /** Where its paws are from their joints, along its spine (forwards) and towards its belly. */
  const paws = (walker: Walker) => {
    const at = (index: number) => {
      const joint = jointOf(walker, index, { x: 0, y: 0 });
      const paw = walker.feet[index];
      return { along: ((paw?.x ?? 0) - joint.x) * walker.face, down: (paw?.y ?? 0) - joint.y };
    };
    return { front: at(FRONT_NEAR), hind: at(HIND_NEAR) };
  };

  it("its legs tell the fall: reaching at first, spread wide in a long fall, braced for the ground", () => {
    const walker = newWalker(180, 100, body);
    moveTo(walker, 180, 100);
    fallFor(walker, 0.2);
    const reaching = paws(walker);
    expect(reaching.front.down).toBeGreaterThan(body.leg * 0.6);
    expect(reaching.front.along).toBeGreaterThan(0);
    expect(reaching.hind.along).toBeLessThan(0);

    fallFor(walker, 0.35);
    expect(walker.fall).toBeGreaterThan(LONG_FALL);
    const spread = paws(walker);
    expect(spread.front.along).toBeGreaterThan(reaching.front.along + body.leg * 0.25);
    expect(spread.hind.along).toBeLessThan(reaching.hind.along - body.leg * 0.25);
    expect(spread.front.down).toBeLessThan(reaching.front.down);

    // Just over the floor its legs come straight down to meet it, and stop at it.
    let braced: ReturnType<typeof paws> | undefined;
    fallFor(walker, 1, pit(), () => {
      if (walker.mode !== "air") return;
      const feet = walker.rig.hip.y + body.leg;
      if (900 - feet < 12 && 900 - feet > 2) braced = paws(walker);
      for (const paw of walker.feet) expect(paw.y).toBeLessThanOrEqual(900.5);
    });
    expect(braced).toBeDefined();
    expect(Math.abs(braced?.front.along ?? 9)).toBeLessThan(body.leg * 0.5);
    expect(braced?.front.down).toBeGreaterThan(body.leg * 0.6);
  });

  it("carries itself for it: back rounded in a fall, arched in a long one, level in a leap", () => {
    const walker = newWalker(180, 100, body);
    moveTo(walker, 180, 100);
    fallFor(walker, 0.15);
    const short: Carriage = { ...carriageOf(walker, mind) };
    fallFor(walker, 0.4);
    const long: Carriage = { ...carriageOf(walker, mind) };
    expect(short.arch).toBeGreaterThan(0);
    expect(long.arch).toBeGreaterThan(short.arch);
    expect(long.tailSway).toBeGreaterThan(short.tailSway);
    // Its back really is arched: its middle above the line from its hips to its chest.
    const { hip, middle, chest } = walker.rig;
    expect((hip.y + chest.y) / 2 - middle.y).toBeGreaterThan(1);

    const leaping = standingAt(100, body, 900);
    simulate(leaping, pit(), 0.2, jumpThen());
    expect(carriageOf(leaping, mind).arch).toBe(0);
  });

  it("looks it: eyes wide and on the ground coming, ears back and fur up in a long fall", () => {
    const walker = newWalker(180, 100, body);
    moveTo(walker, 180, 100);
    fallFor(walker, 0.15);
    const short = catPoseOf({ key: "c", walker, mind, time: 1.3 });
    expect(short.eyes).toBe("wide");
    expect(short.glance.y).toBe(1);
    expect(short.ears).toBeGreaterThan(0);
    expect(short.puff).toBe(0);
    fallFor(walker, 0.4);
    const long = catPoseOf({ key: "c", walker, mind, time: 1.3 });
    expect(long.ears).toBeGreaterThan(short.ears);
    expect(long.puff).toBeGreaterThan(0);
    const recording = recordingPen();
    drawCat(recording.pen, walker, body, coatOf("ginger"), long);
    expect(recording.depth()).toBe(0);
    for (const point of recording.points) expect(Number.isFinite(point.x + point.y)).toBe(true);
  });
});

describe("landing", () => {
  /** Dropped from `height` over the floor: the dip of the landing, and how low it sank. */
  const land = (height: number) => {
    const walker = newWalker(180, 900 - body.height - height, body);
    moveTo(walker, 180, 900 - body.height - height);
    let squash = 0;
    let lowest = Infinity;
    let recovered: number | undefined;
    let landedAt: number | undefined;
    fallFor(walker, 3, pit(), (t) => {
      if (walker.mode !== "ground") return;
      landedAt ??= t;
      squash = Math.max(squash, walker.squash);
      lowest = Math.min(lowest, 900 - walker.rig.chest.y);
      if (recovered === undefined && walker.squash === 0) recovered = t - landedAt;
    });
    return { walker, squash, lowest, recovered: recovered ?? Infinity };
  };

  it("takes the ground with a dip and comes back up from it: deeper and longer after a long fall", () => {
    const hop = land(12);
    const fall = land(420);
    expect(hop.squash).toBeGreaterThan(0);
    expect(hop.squash).toBeLessThan(0.35);
    expect(fall.squash).toBeGreaterThan(0.8);
    // Its chest sinks lower after the long fall, and it takes longer over it.
    expect(fall.lowest).toBeLessThan(hop.lowest - 1.5);
    expect(fall.lowest).toBeGreaterThan(body.radius * 0.9);
    expect(fall.recovered).toBeGreaterThan(hop.recovered + 0.15);
    expect(fall.recovered).toBeLessThan(0.6);
    // Up again, standing as tall as ever, and at rest.
    for (const { walker } of [hop, fall]) {
      expect(walker.squash).toBe(0);
      expect(900 - walker.rig.hip.y).toBeCloseTo(STANDING.hip, 0);
      expect(900 - walker.rig.chest.y).toBeCloseTo(STANDING.chest, 0);
      expect(walker.resting).toBe(true);
    }
  });

  it("crouches into the landing: lower in front, and the figure a little rounder", () => {
    const walker = newWalker(180, 300, body);
    moveTo(walker, 180, 300);
    let dipped: Carriage | undefined;
    let rounder = 0;
    fallFor(walker, 2, pit(), () => {
      if (walker.mode !== "ground" || walker.squash < 0.6) return;
      dipped ??= { ...carriageOf(walker, mind) };
      rounder = Math.max(rounder, catPoseOf({ key: "c", walker, mind, time: 1 }).squash);
    });
    expect(dipped?.hip).toBeLessThan(STANDING.hip - 2);
    expect(dipped?.chest).toBeLessThan(dipped?.hip ?? 0);
    expect(rounder).toBeGreaterThan(0.6);
  });

  it("a hard landing takes it a moment to gather itself from; a hop does not", () => {
    const thinks = (height: number) => {
      const walker = newWalker(180, 900 - body.height - height, body);
      moveTo(walker, 180, 900 - body.height - height);
      const own = newCatMind();
      beginCat(own, "stroll", Infinity);
      own.dir = 1;
      own.timer = 99;
      own.weary = 99;
      const random = seeded(4);
      let still = 0;
      const view = { x: 0, y: 0, width: 400, height: 900 };
      for (let t = 0; t < 3; t += STEP) {
        const input = thinkCat(own, { walker, body, world: pit(), view, random }, STEP);
        if (walker.mode === "ground" && input === STILL) still += STEP;
        simulate(walker, pit(), STEP, () => input, body, undefined, carriageOf(walker, own));
      }
      return still;
    };
    expect(thinks(12)).toBe(0);
    expect(thinks(420)).toBeGreaterThan(0.1);
    expect(thinks(420)).toBeLessThan(0.4);
  });
});
