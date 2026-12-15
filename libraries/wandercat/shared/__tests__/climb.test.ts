import { describe, expect, it, vi } from "vitest";

import {
  carry,
  newWalker,
  STANDING,
  stepWalker,
  STILL,
  type Input,
  type Walker,
} from "../body/body";
import { ledgeAcross, wallAhead, wallWithin } from "../body/terrain";
import { catBody } from "../cat/cat";
import { beginCat, newCatMind, thinkCat, type CatMind } from "../cat/mind";
import { carriageOf, catPoseOf } from "../cat/pose";
import { seeded } from "../core/random";
import type { Rect } from "../core/shapes";
import { STEP } from "../theater/scene";
import { EMPTY, Fenced, walled, type World } from "../world/world";
import { AVERAGE_BODY as body, room, roomWith, simulate, standingAt } from "./worlds";

// These tests live through minutes of simulated time: slow on a loaded machine.
vi.setConfig({ testTimeout: 30_000 });

/** A room 400 wide whose floor is 600 down: walls to climb at both sides. */
const shaft = () => room(400, 600);

/** At the wall on the right, a jump at it with its paws ready, then `then`. */
const takeHold = (world: World = shaft(), floor = 600): Walker => {
  const walker = standingAt(360, body, floor);
  simulate(walker, world, 0.6, (t) => ({
    dir: 1,
    jump: t === 0,
    up: false,
    down: false,
    spring: 0.55,
    grab: true,
  }));
  return walker;
};

const up: Input = { dir: 0, jump: false, up: true, down: false };
const down: Input = { dir: 0, jump: false, up: false, down: true };

describe("the sides of the window", () => {
  it("are walls wherever the page inside them is not, and move with the view", () => {
    const fence = new Fenced();
    fence.inside = walled(EMPTY, { left: -1000, right: 2000, bottom: 200 });
    fence.left = 0;
    fence.right = 400;
    expect(fence.solidAt(-1, 50)).toBe(true);
    expect(fence.solidAt(0, 50)).toBe(false);
    expect(fence.solidAt(399, 50)).toBe(false);
    expect(fence.solidAt(400, 50)).toBe(true);
    expect(fence.solidAt(200, 200)).toBe(true);
    fence.left = 300;
    fence.right = 700;
    expect(fence.solidAt(200, 50)).toBe(true);
    expect(fence.solidAt(500, 50)).toBe(false);
  });
});

describe("on a wall", () => {
  it("jumping at a wall with its paws ready, takes hold: upright against it, head up", () => {
    const walker = takeHold();
    const { hip, chest, head } = walker.rig;
    expect(walker.mode).toBe("cling");
    expect(walker.anchor?.wall).toBe(1);
    // Its chest over its hips, all of it out of the wall, its paws over its head.
    expect(hip.y - chest.y).toBeGreaterThan(body.segment * 1.5);
    expect(Math.abs(chest.x - hip.x)).toBeLessThan(body.radius);
    expect(head.y).toBeLessThan(chest.y);
    for (const part of walker.rig.parts) expect(part.x + part.radius).toBeLessThanOrEqual(400.5);
    expect(walker.anchor?.y).toBeLessThan(chest.y);
    // It has left the floor behind.
    expect(hip.y + body.leg).toBeLessThan(600);
  });

  it("the same jump with its paws not ready only bumps into the wall", () => {
    const walker = standingAt(360, body, 600);
    simulate(walker, shaft(), 1.2, (t) => ({ dir: 1, jump: t === 0, up: false, down: false }));
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(600);
  });

  it("does not take hold of the end of a thin shelf, only of a wall", () => {
    // A shelf 10px thick at chest height, its end facing the cat.
    const shelf = roomWith([{ x: 392, y: 560, width: 8, height: 10 }], 392, 600);
    const walker = standingAt(352, body, 600);
    let clung = false;
    simulate(
      walker,
      shelf,
      1.2,
      (t) => ({ dir: 1, jump: t === 0, up: false, down: false, spring: 0.4, grab: true }),
      body,
      () => {
        if (walker.mode === "cling") clung = true;
      },
    );
    expect(clung).toBe(true);
    // That one is the room's own wall behind the shelf: tall. A lone post's end is not.
    const post = walled(roomWith([{ x: 380, y: 560, width: 40, height: 10 }], 800, 600), {
      left: 0,
      right: 800,
      bottom: 600,
    });
    const other = standingAt(340, body, 600);
    let held = false;
    simulate(
      other,
      post,
      1.2,
      (t) => ({ dir: 1, jump: t === 0, up: false, down: false, spring: 0.4, grab: true }),
      body,
      () => {
        if (other.mode === "cling") held = true;
      },
    );
    expect(held).toBe(false);
  });

  it("climbs in short bursts with a pause between them, never in one long pull", () => {
    const walker = takeHold();
    const from = walker.rig.chest.y;
    let pulling = 0;
    let holding = 0;
    let longest = 0;
    let burst = 0;
    simulate(
      walker,
      shaft(),
      3,
      () => up,
      body,
      () => {
        if (walker.anchor?.pull === 1) {
          pulling += STEP;
          burst += STEP;
          longest = Math.max(longest, burst);
        } else {
          holding += STEP;
          burst = 0;
        }
      },
    );
    expect(walker.mode).toBe("cling");
    // Well up the wall, and it took its time: more of it spent holding on than pulling.
    expect(from - walker.rig.chest.y).toBeGreaterThan(120);
    expect(from - walker.rig.chest.y).toBeLessThan(300);
    expect(longest).toBeLessThan(0.3);
    expect(holding).toBeGreaterThan(pulling);
    // Still upright against the wall.
    expect(walker.rig.hip.y - walker.rig.chest.y).toBeGreaterThan(body.segment * 1.5);
  });

  it("stops under a ceiling: it never climbs into what is over its head", () => {
    const capped = roomWith([{ x: 300, y: 380, width: 100, height: 20 }], 400, 600);
    const walker = takeHold(capped);
    simulate(walker, capped, 5, () => up);
    expect(walker.mode).toBe("cling");
    expect(walker.rig.head.y - walker.rig.head.radius).toBeGreaterThanOrEqual(399);
  });

  it("slides down no faster than its claws let it, and steps off at the foot of the wall", () => {
    const walker = takeHold();
    simulate(walker, shaft(), 2, () => up);
    const high = walker.rig.hip.y;
    let fastest = 0;
    simulate(
      walker,
      shaft(),
      0.5,
      () => down,
      body,
      () => {
        fastest = Math.max(fastest, walker.vy);
      },
    );
    expect(walker.mode).toBe("cling");
    expect(walker.anchor?.pull).toBe(-1);
    expect(walker.rig.hip.y).toBeGreaterThan(high + 30);
    expect(fastest).toBeLessThan(200);
    simulate(walker, shaft(), 4, () => (walker.mode === "cling" ? down : STILL));
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(600);
    expect(walker.chestGround).toBe(600);
  });

  it("kicks off the wall: up and away from it, turned to face where it goes, landing on its feet", () => {
    const walker = takeHold();
    simulate(walker, shaft(), 1.5, () => up);
    const from = walker.rig.hip.x;
    carry(walker, STANDING, STEP);
    stepWalker(
      walker,
      { dir: -1, jump: true, up: false, down: false, spring: 0.7 },
      shaft(),
      body,
      STEP,
    );
    expect(walker.mode).toBe("air");
    expect(walker.anchor).toBeUndefined();
    expect(walker.face).toBe(-1);
    expect(walker.leapt).toBeDefined();
    expect(walker.vx).toBeLessThan(-150);
    expect(walker.vy).toBeLessThan(-300);
    simulate(walker, shaft(), 3);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(600);
    expect(walker.chestGround).toBe(600);
    // A good way out from the wall, on its feet.
    expect(from - walker.rig.hip.x).toBeGreaterThan(80);
    expect(Math.abs(walker.rig.chest.y - walker.rig.hip.y)).toBeLessThan(2);
  });

  it("lets go when it pushes away, and falls: not a jump", () => {
    const walker = takeHold();
    simulate(walker, shaft(), 1.5, () => up);
    simulate(walker, shaft(), 0.1, () => ({ dir: -1, jump: false, up: false, down: false }));
    expect(walker.mode).toBe("air");
    expect(walker.leapt).toBeUndefined();
    expect(walker.fall).toBeGreaterThan(0);
    // It turned its back to the wall as it came off.
    expect(walker.face).toBe(-1);
  });

  it("its grip gives after a while without moving, and when the wall goes away", () => {
    const tired = takeHold();
    let held = 0;
    simulate(tired, shaft(), 9, undefined, body, () => {
      if (tired.mode === "cling") held += STEP;
    });
    expect(held).toBeGreaterThan(5);
    expect(held).toBeLessThan(8);
    expect(tired.mode).toBe("ground");

    const shaken = takeHold();
    // The window grows wider: the wall it held is 100px further off.
    simulate(shaken, room(500, 600), 0.1);
    expect(shaken.mode).toBe("air");
    expect(shaken.anchor).toBeUndefined();
    expect(shaken.fall).toBeGreaterThan(0);
  });

  it("at the top of a box's side its paws come over the edge, and it pulls itself up onto it", () => {
    // A box 260px tall: far more than a jump.
    const box = roomWith([{ x: 200, y: 340, width: 200, height: 260 }], 400, 600);
    const walker = standingAt(160, body, 600);
    simulate(walker, box, 0.6, (t) => ({
      dir: 1,
      jump: t === 0,
      up: false,
      down: false,
      spring: 0.55,
      grab: true,
    }));
    expect(walker.mode).toBe("cling");
    let hung = false;
    simulate(
      walker,
      box,
      8,
      () => (walker.mode === "cling" || walker.mode === "hang" ? up : STILL),
      body,
      () => {
        if (walker.mode === "hang") hung = true;
      },
    );
    expect(hung).toBe(true);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(340);
    expect(walker.chestGround).toBe(340);
    expect(walker.rig.chest.x).toBeGreaterThan(200);
  });

  it("holds itself as a climbing cat: looking up the wall, eyes open, paws on it", () => {
    const walker = takeHold();
    const mind = newCatMind();
    simulate(walker, shaft(), 1, () => up, body, undefined, carriageOf(walker, mind));
    const pose = catPoseOf({ key: "c", walker, mind, time: 1 });
    expect(pose.glance).toEqual({ x: 1, y: 0 });
    expect(pose.eyes === "open" || pose.eyes === "shut").toBe(true);
    const anchor = walker.anchor;
    expect(anchor).toBeDefined();
    // Front paws at its hold or just over it, hind paws under its hips, all on the wall.
    const [frontNear, frontFar, hindNear, hindFar] = walker.feet;
    for (const paw of [frontNear, frontFar, hindNear, hindFar]) {
      expect(Math.abs((paw?.x ?? 0) - (anchor?.x ?? 0))).toBeLessThan(3);
    }
    expect(frontNear?.y).toBeLessThan(walker.rig.chest.y);
    expect(hindNear?.y).toBeGreaterThan(walker.rig.hip.y);
  });
});

/** Where a body's box starts when its chest falls a pixel clear of an edge at 200. */
const FALLS_AT = 199 - body.radius * 2 - body.segment * 2;

describe("catching an edge", () => {
  /** A ledge on the right, its top at 300, over a floor at 600. */
  const ledge = () => roomWith([{ x: 200, y: 300, width: 200, height: 20 }], 400, 600);

  /** Falling past the ledge's edge, facing it, its chest a pixel off it. */
  const falling = () => newWalker(FALLS_AT, 230, body);

  it("falling past an edge with its paws ready, hooks it without steering for it", () => {
    const walker = falling();
    simulate(walker, ledge(), 1, () =>
      walker.mode === "hang" ? STILL : { dir: 0, jump: false, up: false, down: false, grab: true },
    );
    expect(walker.mode).toBe("hang");
    expect(walker.anchor?.wall).toBe(0);
    expect(walker.anchor?.y).toBe(300);
  });

  it("falling past it with its paws not ready, falls on", () => {
    const walker = falling();
    simulate(walker, ledge(), 1.5);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(600);
  });
});

describe("reading walls and ledges", () => {
  const at = (x: number, floor = 600) => {
    const walker = newWalker(x, floor - body.height, body);
    walker.mode = "ground";
    return walker;
  };

  it("tells a wall from something to jump onto", () => {
    const low = roomWith([{ x: 300, y: 540, width: 100, height: 60 }], 400, 600);
    const walker = at(300 - body.width - 2);
    expect(wallAhead(low, body, walker, 1, 40)).toBe(true);
    expect(wallAhead(low, body, walker, 1, 120)).toBe(false);
    expect(wallAhead(low, body, walker, -1, 40)).toBe(false);
  });

  it("finds a wall a short walk away, and one just across a gap, but not one beyond a pit", () => {
    const walker = at(200);
    expect(wallWithin(shaft(), body, walker, 1, 220, 100)).toBe(true);
    expect(wallWithin(shaft(), body, walker, 1, 80, 100)).toBe(false);
    // A platform that ends 50px short of the wall on the right.
    const short = roomWith([{ x: 100, y: 400, width: 250, height: 10 }], 400, 600);
    const high = at(250, 400);
    expect(wallWithin(short, body, high, 1, 220, 100)).toBe(false);
    expect(wallWithin(short, body, high, 1, 220, 100, 70)).toBe(true);
    expect(wallWithin(short, body, high, 1, 220, 100, 30)).toBe(false);
  });

  it("finds a ledge across from a wall, near its own level, with room to stand on it", () => {
    const world = roomWith(
      [
        { x: 250, y: 380, width: 100, height: 10 },
        { x: 250, y: 320, width: 100, height: 10 },
      ],
      400,
      600,
    );
    // From the wall on the right at feet height 400, looking left: the lower ledge's near edge.
    const perch = ledgeAcross(world, body, 399, 400, -1, 140, 70, 36);
    expect(perch?.y).toBe(380);
    expect(perch?.x).toBeGreaterThan(250);
    expect(perch?.x).toBeLessThan(350);
    // Nothing within reach from the wall on the left, and the floor far below is no ledge.
    expect(ledgeAcross(world, body, 0, 400, 1, 140, 70, 36)).toBeUndefined();
    expect(ledgeAcross(shaft(), body, 399, 400, -1, 140, 70, 36)).toBeUndefined();
  });
});

describe("a cat that climbs", () => {
  const view: Rect = { x: 0, y: 0, width: 400, height: 600 };

  /** A mind and its body living in `world` for `seconds`, `each` step looked at. */
  const live = (
    mind: CatMind,
    walker: Walker,
    world: World,
    seconds: number,
    seed: number,
    each?: (t: number) => void,
    scroll?: () => number,
  ) => {
    // Seeds far apart, and the first numbers let go: small seeds start out much alike.
    const random = seeded(seed * 7919);
    for (let i = 0; i < 10; i++) random();
    for (let t = 0; t < seconds; t += STEP) {
      const input = thinkCat(
        mind,
        { walker, body, world, view, random, scroll: scroll?.() ?? 0 },
        STEP,
      );
      carry(walker, carriageOf(walker, mind), STEP);
      stepWalker(walker, input, world, mind.hurry ? catBody(1, 190) : body, STEP);
      each?.(t);
    }
  };

  /** A cat that has made up its mind to climb the wall on its right. */
  const climber = (x = 300) => {
    const walker = standingAt(x, body, 600);
    simulate(walker, shaft(), 0.5);
    const mind = newCatMind();
    beginCat(mind, "climb", 14);
    mind.wall = 1;
    mind.dir = 1;
    mind.weary = 0;
    return { walker, mind };
  };

  it("runs at its wall, takes hold, climbs in spells with rests, and comes down again", () => {
    const { walker, mind } = climber();
    let clung = 0;
    let highest = Infinity;
    let rested = 0;
    live(mind, walker, shaft(), 16, 5, () => {
      if (walker.mode !== "cling") return;
      clung += STEP;
      highest = Math.min(highest, walker.rig.hip.y);
      if (walker.anchor?.pull === 0 && mind.rest > 0) rested += STEP;
    });
    // It went well up the wall, stayed a few seconds, rested on the way, and is down again.
    expect(600 - highest).toBeGreaterThan(80);
    expect(clung).toBeGreaterThan(2);
    expect(clung).toBeLessThan(9);
    expect(rested).toBeGreaterThan(0.2);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(600);
    expect(mind.activity).not.toBe("climb");
    // And it will not climb again for a while.
    expect(mind.weary).toBeGreaterThan(5);
  });

  it("never climbs out of the top of the screen", () => {
    for (const seed of [1, 2, 3, 4]) {
      const { walker, mind } = climber();
      mind.grip = Infinity;
      let top = Infinity;
      live(mind, walker, room(400, 200), 14, seed, () => {
        if (walker.mode === "cling") mind.grip = 99;
        top = Math.min(top, walker.rig.head.y - walker.rig.head.radius);
      });
      expect(top).toBeGreaterThan(0);
    }
  });

  it("kicks across to a ledge it sees from the wall, and lands on it", () => {
    // A ledge 70px off the wall on the right, a little way up it.
    const world = roomWith([{ x: 200, y: 500, width: 130, height: 10 }], 400, 600);
    let landed = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const walker = standingAt(360, body, 600);
      simulate(walker, world, 0.5);
      const mind = newCatMind();
      beginCat(mind, "climb", 14);
      mind.wall = 1;
      mind.dir = 1;
      mind.weary = 0;
      let leapt = false;
      live(mind, walker, world, 12, seed, () => {
        if (mind.activity === "leap" && walker.mode === "air") leapt = true;
      });
      expect(walker.mode).toBe("ground");
      if (leapt && walker.hipGround === 500) landed++;
    }
    expect(landed).toBeGreaterThanOrEqual(2);
  });

  it("a page that jumps under it shakes it off the wall", () => {
    const { walker, mind } = climber();
    let scroll = 0;
    let shaken: number | undefined;
    live(
      mind,
      walker,
      shaft(),
      6,
      5,
      (t) => {
        const high = walker.rig.hip.y < 470;
        if (walker.mode === "cling" && high && shaken === undefined) {
          scroll = 5000;
          shaken = t;
        } else if (shaken !== undefined && t > shaken + 0.05) scroll = 0;
        if (shaken !== undefined && t < shaken + 0.3 && t > shaken + 0.1) {
          expect(walker.mode).toBe("air");
          expect(walker.fall).toBeGreaterThan(0);
        }
      },
      () => scroll,
    );
    expect(shaken).toBeDefined();
    expect(walker.mode).toBe("ground");
  });

  it("strolling into the side of something tall, now and then climbs it to the top", () => {
    // A box 120px tall in a wide room: it could clear it in one jump, and often does.
    const world = roomWith([{ x: 250, y: 480, width: 150, height: 120 }], 400, 600);
    let climbed = 0;
    let onTop = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const walker = standingAt(150, body, 600);
      simulate(walker, world, 0.5);
      const mind = newCatMind();
      beginCat(mind, "stroll", Infinity);
      mind.dir = 1;
      mind.timer = 6;
      mind.weary = 0;
      let clung = false;
      live(mind, walker, world, 8, seed, () => {
        if (walker.mode === "cling") clung = true;
        if (mind.activity !== "stroll" && mind.activity !== "climb") {
          beginCat(mind, "stroll", Infinity);
          mind.dir = 1;
          mind.timer = 6;
        }
      });
      if (clung) climbed++;
      if (walker.hipGround === 480) onTop++;
    }
    expect(climbed).toBeGreaterThanOrEqual(2);
    expect(climbed).toBeLessThanOrEqual(6);
    expect(onTop).toBeGreaterThanOrEqual(4);
  });

  it("takes a deep drop backwards now and then: it turns, hangs from the edge, and drops", () => {
    // A shelf 250px over the floor; the cat strolls to its right end.
    const world = roomWith([{ x: 0, y: 340, width: 250, height: 10 }], 400, 600);
    let lowered = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const walker = standingAt(150, body, 340);
      simulate(walker, world, 0.5);
      const mind = newCatMind();
      beginCat(mind, "stroll", Infinity);
      mind.dir = 1;
      mind.timer = 20;
      mind.hopping = true;
      mind.weary = 99;
      let hung = false;
      let backwards = false;
      live(mind, walker, world, 12, seed, () => {
        if (walker.mode === "hang") {
          hung = true;
          // Its front paws on the edge it came from: facing the shelf, below its top.
          if (mind.descent === "drop" && walker.face === -1) backwards = true;
        }
        if (walker.mode === "ground" && walker.hipGround === 600) mind.dir = 0;
        else if (mind.descent === undefined && walker.mode === "ground") {
          mind.dir = 1;
          mind.hopping = true;
          mind.timer = 20;
        }
      });
      expect(walker.mode).toBe("ground");
      expect(walker.hipGround).toBe(600);
      expect(mind.descent).toBeUndefined();
      if (hung && backwards) lowered++;
    }
    expect(lowered).toBeGreaterThanOrEqual(1);
    expect(lowered).toBeLessThanOrEqual(8);
  });

  it("an edge it catches as it falls it dangles from, then pulls itself up or lets go", () => {
    const world = roomWith([{ x: 200, y: 300, width: 200, height: 20 }], 400, 600);
    let up = 0;
    let off = 0;
    let dangled = Infinity;
    for (let seed = 1; seed <= 16; seed++) {
      const walker = newWalker(FALLS_AT, 230, body);
      const mind = newCatMind();
      beginCat(mind, "sit", Infinity);
      let hanging = 0;
      live(mind, walker, world, 5, seed, () => {
        if (walker.mode === "hang") hanging += STEP;
      });
      expect(walker.mode).toBe("ground");
      if (hanging === 0) continue;
      dangled = Math.min(dangled, hanging);
      if (walker.hipGround === 300) up++;
      else off++;
    }
    // It catches it more often than not; most times it climbs up, sometimes it drops.
    expect(up + off).toBeGreaterThanOrEqual(7);
    expect(up).toBeGreaterThan(off);
    expect(off).toBeGreaterThanOrEqual(1);
    expect(dangled).toBeGreaterThan(0.4);
  });
});
