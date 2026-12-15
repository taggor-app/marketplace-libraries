import { describe, expect, it, vi } from "vitest";

import {
  buried,
  carry,
  fling,
  moveTo,
  reachOf,
  rouse,
  STANDING,
  stepWalker,
  STILL,
  unstick,
  type Carriage,
  type Input,
} from "../body/body";
import { groundBelow, overlap } from "../body/contact";
import { catBody } from "../cat/cat";
import { seeded } from "../core/random";
import { STEP } from "../theater/scene";
import { EMPTY, Grid } from "../world/world";
import {
  AVERAGE_BODY as body,
  jumpThen,
  left,
  over,
  right,
  room,
  roomWith,
  simulate,
  standingAt,
} from "./worlds";

// These tests live through minutes of simulated time: slow on a loaded machine.
vi.setConfig({ testTimeout: 30_000 });

/** Lying down, limp: its legs folded, nothing holding its shape. */
const LYING: Carriage = {
  ...STANDING,
  hip: 5.2,
  chest: 5.2,
  span: 0.85,
  tone: 0.12,
  headX: 5.6,
  headY: 0.6,
  grip: true,
  legs: "tuck",
};

describe("a round part against the world", () => {
  const floor = room(400, 200);

  it("rests on a floor exactly, and is pushed straight up out of it", () => {
    expect(overlap(floor, 100, 194.8, 5)).toBeUndefined();
    const sunk = overlap(floor, 100, 197, 5);
    expect(sunk?.depth).toBeCloseTo(2);
    expect(sunk?.nx).toBeCloseTo(0);
    expect(sunk?.ny).toBeCloseTo(-1);
  });

  it("leans away from a corner it touches", () => {
    const block = roomWith([{ x: 100, y: 150, width: 100, height: 50 }]);
    const hit = overlap(block, 97, 147, 5);
    expect(hit).toBeDefined();
    expect(hit?.nx).toBeLessThan(-0.5);
    expect(hit?.ny).toBeLessThan(-0.5);
  });

  it("finds its way out when its center is inside something", () => {
    const block = roomWith([{ x: 100, y: 150, width: 100, height: 50 }]);
    const hit = overlap(block, 102, 170, 5);
    expect(hit?.buried).toBe(true);
    expect(hit?.nx).toBeLessThan(-0.9);
  });

  it("finds the top of the ground under a point, and no floor inside a wall", () => {
    expect(groundBelow(floor, 50, 100, 260)).toBe(200);
    expect(groundBelow(floor, 50, 100, 150)).toBeUndefined();
    expect(groundBelow(floor, 50, 205, 260)).toBeUndefined();
  });
});

describe("standing and walking", () => {
  it("falls, lands and stands at the height of its legs, level, then rests", () => {
    const walker = standingAt(100, body, 120);
    simulate(walker, room(), 2);
    expect(walker.mode).toBe("ground");
    expect(over(walker.rig.hip)).toBeCloseTo(STANDING.hip, 0);
    expect(over(walker.rig.chest)).toBeCloseTo(STANDING.chest, 0);
    expect(walker.hipGround).toBe(200);
    expect(walker.chestGround).toBe(200);
    expect(walker.landed).toBeGreaterThan(200);
    // Its trunk never touches the ground: it stands on its legs.
    expect(walker.rig.middle.touching).toBe(false);
    expect(walker.resting).toBe(true);
  });

  it("stands the same at every size", () => {
    for (const scale of [0.9, 1.3, 1.7]) {
      const large = catBody(scale);
      const walker = standingAt(100, large);
      simulate(walker, room(), 1.5, undefined, large);
      expect(over(walker.rig.hip) / scale).toBeCloseTo(STANDING.hip, 0);
      expect(over(walker.rig.head) / scale).toBeGreaterThan(15);
    }
  });

  it("walks at its pace, and its box goes with it", () => {
    const walker = standingAt(50);
    simulate(walker, room(), 0.5);
    const from = walker.x;
    simulate(walker, room(), 2, () => right);
    expect(walker.x - from).toBeGreaterThan(body.walk * 1.8);
    expect(walker.x - from).toBeLessThan(body.walk * 2.05);
    expect(walker.vx).toBeCloseTo(body.walk);
    expect(walker.stride).toBeGreaterThan(90);
  });

  it("turns round on the spot, its two ends changing places, and walks the other way", () => {
    const walker = standingAt(200);
    simulate(walker, room(), 0.5);
    expect(walker.rig.chest.x).toBeGreaterThan(walker.rig.hip.x);
    simulate(walker, room(), 0.2, () => left);
    expect(walker.turn).toBeDefined();
    simulate(walker, room(), 0.8, () => left);
    expect(walker.turn).toBeUndefined();
    expect(walker.face).toBe(-1);
    expect(walker.roll).toBeCloseTo(-1);
    expect(walker.rig.chest.x).toBeLessThan(walker.rig.hip.x);
    expect(walker.rig.head.x).toBeLessThan(walker.rig.chest.x);
    expect(walker.vx).toBeLessThan(-40);
  });

  it("stops at a wall and says it is blocked", () => {
    const walker = standingAt(300);
    simulate(walker, room(400), 3, () => right);
    expect(walker.blocked).toBe(1);
    expect(Math.abs(walker.vx)).toBeLessThan(1);
    for (const part of walker.rig.parts) expect(part.x + part.radius).toBeLessThan(400.5);
  });

  it("tilts up a flight of low steps, and stops at one too tall", () => {
    const steps = Array.from({ length: 5 }, (_, i) => ({
      x: 120 + i * 30,
      y: 200 - (i + 1) * 8,
      width: 300,
      height: (i + 1) * 8,
    }));
    const walker = standingAt(60);
    let tilt = 0;
    simulate(
      walker,
      roomWith(steps),
      5,
      () => right,
      body,
      () => {
        tilt = Math.max(tilt, walker.rig.hip.y - walker.rig.chest.y);
      },
    );
    expect(walker.chestGround).toBe(160);
    expect(tilt).toBeGreaterThan(4);

    const tall = roomWith([{ x: 150, y: 170, width: 250, height: 30 }]);
    const stopped = standingAt(60);
    simulate(stopped, tall, 3, () => right);
    expect(stopped.chestGround).toBe(200);
    expect(stopped.blocked).toBe(1);
  });

  it("steps over the cracks between letters without a dip", () => {
    const letters = Array.from({ length: 12 }, (_, i) => ({
      x: 40 + i * 20,
      y: 170,
      width: 14,
      height: 30,
    }));
    const walker = standingAt(44, body, 170);
    const world = roomWith(letters);
    simulate(walker, world, 0.5);
    let lowest = Infinity;
    simulate(
      walker,
      world,
      3,
      () => right,
      body,
      () => {
        lowest = Math.min(lowest, over(walker.rig.chest, 170), over(walker.rig.hip, 170));
      },
    );
    expect(walker.x).toBeGreaterThan(180);
    expect(lowest).toBeGreaterThan(STANDING.chest - 1.5);
  });

  it("plants its paws: one on the ground stays where it was put down while the body walks on", () => {
    const walker = standingAt(50);
    simulate(walker, room(), 0.6);
    for (const foot of walker.feet) {
      expect(foot.planted).toBe(true);
      expect(foot.y).toBeCloseTo(200, 0);
    }
    const spots = new Set<number>();
    let slid = 0;
    let last = walker.feet.map((foot) => ({ x: foot.x, planted: foot.planted && foot.swing >= 1 }));
    simulate(
      walker,
      room(),
      2,
      () => right,
      body,
      () => {
        walker.feet.forEach((foot, i) => {
          const was = last[i];
          const down = foot.planted && foot.swing >= 1;
          if (down && was?.planted === true) slid = Math.max(slid, Math.abs(foot.x - was.x));
          if (down) spots.add(Math.round(foot.x));
        });
        last = walker.feet.map((foot) => ({ x: foot.x, planted: foot.planted && foot.swing >= 1 }));
      },
    );
    expect(slid).toBe(0);
    // Many steps along the way, not one long slide.
    expect(spots.size).toBeGreaterThan(12);
  });
});

describe("gaps", () => {
  /** Two blocks with a gap between them from x 150 to `150 + width`, their tops 60 over the floor. */
  const gap = (width: number) =>
    roomWith([
      { x: 0, y: 140, width: 150, height: 60 },
      { x: 150 + width, y: 140, width: 250 - width, height: 60 },
    ]);

  it("steps across a gap its paws can span", () => {
    const walker = standingAt(80, body, 140);
    let lowest = Infinity;
    simulate(
      walker,
      gap(12),
      4,
      () => right,
      body,
      () => {
        lowest = Math.min(lowest, over(walker.rig.chest, 140));
      },
    );
    expect(walker.rig.hip.x).toBeGreaterThan(170);
    expect(walker.hipGround).toBe(140);
    expect(lowest).toBeGreaterThan(STANDING.chest - 2);
  });

  it("sinks front first into one too wide, its hind end still up on the edge", () => {
    const walker = standingAt(80, body, 140);
    let hung = false;
    simulate(
      walker,
      gap(44),
      4,
      () => right,
      body,
      () => {
        const { hip, chest } = walker.rig;
        if (walker.hipGround === 140 && walker.chestGround === undefined && chest.y > hip.y + 6) {
          hung = true;
        }
      },
    );
    expect(hung).toBe(true);
    // Then all of it is down in the gap, on its feet.
    expect(walker.hipGround).toBe(200);
    expect(walker.chestGround).toBe(200);
    expect(walker.rig.hip.x).toBeGreaterThan(150);
    expect(walker.rig.chest.x).toBeLessThan(194);
  });

  it("leans over an edge it stands at, and stays there", () => {
    const world = gap(60);
    const walker = standingAt(80, body, 140);
    simulate(walker, world, 5, () => (walker.chestGround === undefined ? STILL : right));
    const { hip, chest } = walker.rig;
    expect(walker.hipGround).toBe(140);
    expect(walker.chestGround).toBeUndefined();
    // Its front hangs down over the gap, a good part of a leg's length, and no further.
    expect(chest.y - hip.y).toBeGreaterThan(body.leg * 0.4);
    expect(chest.y - hip.y).toBeLessThan(body.leg);
    expect(Math.abs(walker.vy)).toBeLessThan(3);
  });

  it("pulls a hanging end back up when it scrambles", () => {
    const world = gap(60);
    const walker = standingAt(80, body, 140);
    simulate(walker, world, 5, () => (walker.chestGround === undefined ? STILL : right));
    const leaning = walker.rig.chest.y - walker.rig.hip.y;
    const scramble: Input = { dir: 0, jump: false, up: true, down: false, back: true };
    simulate(walker, world, 1.2, () => scramble);
    expect(walker.rig.chest.y - walker.rig.hip.y).toBeLessThan(leaning / 2);
    expect(walker.hipGround).toBe(140);
    expect(walker.chestGround).toBe(140);
  });

  it("standing, its back is straight; lying limp with one end over an edge, that end hangs down", () => {
    const world = gap(60);
    const lie = (carriage: Carriage) => {
      // Its hips on the edge, its chest out over the gap.
      const walker = standingAt(146 - body.radius, body, 140);
      simulate(walker, world, 3, undefined, body, undefined, carriage);
      return walker;
    };
    const limp = lie(LYING);
    expect(limp.rig.chest.y - limp.rig.hip.y).toBeGreaterThan(3);
    expect(limp.rig.hip.y).toBeLessThan(140);
    expect(limp.resting).toBe(true);

    const upright = standingAt(60, body, 140);
    simulate(upright, world, 2);
    const { hip, middle, chest } = upright.rig;
    expect(Math.abs(middle.y - (hip.y + chest.y) / 2)).toBeLessThan(0.5);
  });

  it("lying on a bump, it drapes over it", () => {
    // A post too thin for either end of it to rest on.
    const bump = roomWith([{ x: 195, y: 188, width: 2, height: 12 }]);
    // Let down onto it, its middle over the bump.
    const walker = standingAt(196 - body.radius - body.segment, body, 186);
    simulate(walker, bump, 6, undefined, body, undefined, LYING);
    const { hip, middle, chest } = walker.rig;
    expect(middle.y).toBeLessThan((hip.y + chest.y) / 2 - 1);
    // It holds on where it lies: it does not slide off.
    expect(middle.y).toBeCloseTo(188 - body.radius, 0);
    expect(walker.resting).toBe(true);
  });
});

describe("in the air", () => {
  it("jumps once per press, as high as it can or as it is asked", () => {
    const height = (spring?: number) => {
      const walker = standingAt(100);
      simulate(walker, room(), 0.5);
      let top = Infinity;
      const press = jumpThen();
      simulate(
        walker,
        room(),
        1.5,
        (t) => ({ ...press(t), ...(spring === undefined ? {} : { spring }) }),
        body,
        () => {
          top = Math.min(top, walker.rig.hip.y);
        },
      );
      expect(walker.mode).toBe("ground");
      return 200 - STANDING.hip - top;
    };
    const most = (body.jump * body.jump) / (2 * body.gravity);
    expect(height()).toBeGreaterThan(most * 0.92);
    expect(height()).toBeLessThan(most * 1.02);
    expect(height(0.5)).toBeLessThan(most * 0.3);
  });

  it("never falls faster than its top speed, nor through the thinnest floor a page has", () => {
    // One cell of the page's grid thick.
    const thin = Grid.covering({ x: 0, y: 0, width: 400, height: 2000 }, 2);
    thin.paint({
      bounds: { x: 0, y: 1500, width: 400, height: 2 },
      contains: (_x, y) => y >= 1500 && y < 1502,
    });
    const walker = standingAt(100, body, 0);
    let fastest = 0;
    simulate(walker, thin, 4, undefined, body, () => {
      fastest = Math.max(fastest, walker.rig.hip.vy);
    });
    expect(fastest).toBeLessThanOrEqual(body.maxFall * 1.01);
    expect(fastest).toBeGreaterThan(body.maxFall * 0.95);
    expect(walker.hipGround).toBe(1500);
    for (const part of walker.rig.parts) expect(part.y).toBeLessThan(1500);
  });

  it("thrown tumbling any which way, turns round and lands on its feet", () => {
    const random = seeded(11);
    for (let i = 0; i < 12; i++) {
      const walker = standingAt(180, body, 80);
      fling(walker, (random() - 0.5) * 500, -random() * 500);
      // A spin: its two ends thrown opposite ways.
      const spin = (random() - 0.5) * 1400;
      walker.rig.hip.vy += spin;
      walker.rig.chest.vy -= spin;
      simulate(walker, room(), 3);
      const { hip, chest, head } = walker.rig;
      expect(walker.mode).toBe("ground");
      expect(walker.hipGround).toBe(200);
      expect(walker.chestGround).toBe(200);
      expect(Math.abs(hip.y - chest.y)).toBeLessThan(1.5);
      expect(head.y).toBeLessThan(chest.y);
      expect(Math.sign(chest.x - hip.x)).toBe(walker.face);
      expect(Math.sign(walker.roll)).toBe(walker.face);
    }
  });

  it("no part of it ever ends a step deep inside something solid, in random worlds", () => {
    const random = seeded(7);
    for (let round = 0; round < 4; round++) {
      const boxes = Array.from({ length: 10 }, () => ({
        x: Math.floor(random() * 360),
        y: 60 + Math.floor(random() * 130),
        width: 10 + Math.floor(random() * 60),
        height: 6 + Math.floor(random() * 30),
      }));
      const world = roomWith(boxes);
      const walker = standingAt(20 + random() * 340, body, 40);
      unstick(world, body, walker);
      let dir: -1 | 1 = 1;
      let deepest = 0;
      simulate(
        walker,
        world,
        8,
        (t) => {
          if (Math.floor(t * 120) % 240 === 0) dir = random() < 0.5 ? -1 : 1;
          return { dir, jump: walker.blocked !== 0, up: true, down: false };
        },
        body,
        () => {
          for (const part of walker.rig.parts) {
            const hit = overlap(world, part.x, part.y, part.radius);
            if (hit !== undefined) deepest = Math.max(deepest, hit.buried ? 99 : hit.depth);
          }
        },
      );
      // Never its center inside anything; squeezed in a corner, no deeper than a grain of the page.
      expect(deepest).toBeLessThan(2.5);
    }
  });
});

describe("ledges", () => {
  /** A wall to the right, its top `height` over the floor. */
  const wall = (height: number) => roomWith([{ x: 200, y: 200 - height, width: 200, height }]);

  /** Runs at the wall, jumps when it bumps into it, pulls up when it hangs. */
  const climb = (height: number, grab: boolean) => {
    const able = { ...body, ledgeGrab: grab };
    const walker = standingAt(120, able);
    let jumped = false;
    let hung = false;
    simulate(
      walker,
      wall(height),
      4,
      () => {
        const jump = !jumped && walker.blocked === 1;
        if (jump) jumped = true;
        return { dir: 1, jump, up: walker.mode === "hang", down: false };
      },
      able,
      () => {
        if (walker.mode === "hang") hung = true;
      },
    );
    return { walker, hung };
  };

  it("hooks a ledge just out of a jump's reach and pulls itself up onto it", () => {
    const most = (body.jump * body.jump) / (2 * body.gravity);
    const { walker, hung } = climb(most + 14, true);
    expect(hung).toBe(true);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(200 - Math.round(most + 14));
    expect(walker.chestGround).toBe(walker.hipGround);
    expect(walker.rig.hip.x).toBeGreaterThan(200);
  });

  it("without the knack for it, falls back", () => {
    const most = (body.jump * body.jump) / (2 * body.gravity);
    const { walker, hung } = climb(most + 14, false);
    expect(hung).toBe(false);
    expect(walker.hipGround).toBe(200);
  });

  it("lets go when told, and falls when the ledge goes away", () => {
    const most = (body.jump * body.jump) / (2 * body.gravity);
    const hang = () => {
      const walker = standingAt(120);
      let jumped = false;
      const world = wall(most + 14);
      for (let t = 0; t < 4 && walker.mode !== "hang"; t += STEP) {
        const jump = !jumped && walker.blocked === 1;
        if (jump) jumped = true;
        carry(walker, STANDING, STEP);
        stepWalker(walker, { dir: 1, jump, up: false, down: false }, world, body, STEP);
      }
      expect(walker.mode).toBe("hang");
      return { walker, world };
    };
    const dropped = hang();
    simulate(dropped.walker, dropped.world, 1.5, () => ({ ...STILL, down: true }));
    expect(dropped.walker.mode).toBe("ground");
    expect(dropped.walker.hipGround).toBe(200);

    const gone = hang();
    simulate(gone.walker, EMPTY, 0.1);
    expect(gone.walker.mode).toBe("air");
    expect(gone.walker.anchor).toBeUndefined();
  });
});

describe("moved about", () => {
  it("is put somewhere whole, and comes out of a box the page drew round it", () => {
    const walker = standingAt(100);
    simulate(walker, room(), 1);
    const head = walker.rig.head.x - walker.x;
    moveTo(walker, 240, 50);
    expect(walker.x).toBe(240);
    expect(walker.y).toBe(50);
    expect(walker.rig.head.x - walker.x).toBeCloseTo(head);
    expect(walker.mode).toBe("air");
    expect(walker.resting).toBe(false);

    const box = roomWith([{ x: 200, y: 20, width: 120, height: 180 }]);
    expect(buried(box, walker)).toBe(true);
    expect(unstick(box, body, walker)).toBe(true);
    expect(buried(box, walker)).toBe(false);
    expect(walker.y + body.height).toBeLessThanOrEqual(20);
    // Nothing free anywhere near: it says so.
    const full = { solidAt: () => true };
    expect(unstick(full, body, walker, 40)).toBe(false);
  });

  it("at rest it is not simulated, until something stirs it", () => {
    const walker = standingAt(100);
    simulate(walker, room(), 2);
    expect(walker.resting).toBe(true);
    const at = { ...walker.rig.hip };
    // The floor gone from under it, it does not notice until it is roused.
    simulate(walker, EMPTY, 0.5);
    expect(walker.rig.hip.y).toBe(at.y);
    rouse(walker);
    simulate(walker, EMPTY, 0.5);
    expect(walker.rig.hip.y).toBeGreaterThan(at.y + 50);
  });

  it("the box the pointer can touch holds every round part of it", () => {
    const walker = standingAt(100);
    simulate(walker, room(), 1);
    const reach = reachOf(walker);
    for (const part of walker.rig.parts) {
      expect(part.x - part.radius).toBeGreaterThanOrEqual(reach.x);
      expect(part.y + part.radius).toBeLessThanOrEqual(reach.y + reach.height);
    }
    expect(reach.width).toBeGreaterThan(body.width * 0.8);
    expect(reach.y + reach.height).toBeLessThan(200);
  });
});
