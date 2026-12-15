import { describe, expect, it, vi } from "vitest";

import { carry, newWalker, STILL as STILL_INPUT, stepWalker } from "../body/body";
import { nearestEdge, perchAhead } from "../body/terrain";
import { catBody } from "../cat/cat";
import { COAT_NAMES, COATS, coatOf } from "../cat/coats";
import { drawCat } from "../cat/figure";
import {
  beginCat,
  CAT_ACTIVITIES,
  newCatMind,
  pet,
  thinkCat,
  type CatMind,
  type CatSituation,
  type ToySight,
} from "../cat/mind";
import { carriageOf, catPoseOf } from "../cat/pose";
import { centerX } from "../core/math";
import { HALO } from "../core/pen";
import { seeded } from "../core/random";
import type { Rect } from "../core/shapes";
import { MOUSE, TOYS, YARN } from "../toys/kinds";
import { Scene, STEP } from "../theater/scene";
import type { World } from "../world/world";
import { recordingPen } from "./pen";
import { room, roomWith } from "./worlds";

// These tests live through minutes of simulated time: slow on a loaded machine.
vi.setConfig({ testTimeout: 30_000 });

const CAST = "cast-1";
const view: Rect = { x: 0, y: 0, width: 400, height: 200 };
const body = catBody(1);

const sceneOf = (seed = 1) => new Scene(seeded(seed));

const run = (
  scene: Scene,
  world: World,
  seconds: number,
  options: { view?: Rect; pointer?: { x: number; y: number; still: number } } = {},
  each?: () => void,
) => {
  for (let t = 0; t < seconds; t += STEP) {
    scene.advance(STEP, world, options.view ?? view, options.pointer);
    each?.();
  }
};

/** A mind living on a floor for `seconds`, the situation filled in by `extra`. */
const live = (mind: CatMind, seconds: number, extra: Partial<CatSituation> = {}, x = 100) => {
  const walker = newWalker(x, 200 - body.height, body);
  walker.mode = "ground";
  const world = room();
  const seen = new Set<string>();
  const time = new Map<string, number>();
  const said = new Set<string>();
  let swats = 0;
  for (let t = 0; t < seconds; t += STEP) {
    const input = thinkCat(
      mind,
      {
        walker,
        body,
        world,
        view,
        random: seeded(Math.floor(t * 1000)),
        ...extra,
      },
      STEP,
    );
    seen.add(mind.activity);
    time.set(mind.activity, (time.get(mind.activity) ?? 0) + STEP);
    if (mind.say !== undefined) said.add(mind.say);
    mind.say = undefined;
    if (mind.swat) swats++;
    carry(walker, carriageOf(walker, mind), STEP);
    stepWalker(walker, input, world, mind.hurry ? catBody(1, 190) : body, STEP);
  }
  return { walker, seen, time, said, swats };
};

const toyAt = (x: number, extra: Partial<ToySight> = {}): ToySight => ({
  x,
  y: 189,
  width: 11,
  height: 11,
  vx: 0,
  vy: 0,
  held: false,
  ...extra,
});

describe("coats", () => {
  it("each has a unique English name and a note, and an unknown name is a ginger", () => {
    expect(new Set(COAT_NAMES).size).toBe(COATS.length);
    for (const coat of COATS) {
      expect(coat.name).toMatch(/^[a-z]+$/);
      expect(coat.note.length).toBeGreaterThan(5);
    }
    expect(coatOf("nonsense").name).toBe("ginger");
    expect(coatOf("siamese").pattern).toBe("points");
  });
});

describe("the cat's body", () => {
  it("is long and low, nimble, and runs only when it hurries", () => {
    expect(body.width).toBeGreaterThan(body.height);
    expect(body.ledgeGrab).toBe(true);
    expect(catBody(1, 190).walk).toBeGreaterThan(body.walk * 3);
    expect(catBody(2).width).toBeCloseTo(body.width * 2);
  });
});

describe("the cat's mind", () => {
  it("keeps a calm day: it rests far more than it moves, and naps", () => {
    const mind = newCatMind();
    const { seen, time } = live(mind, 600);
    for (const activity of ["stroll", "sit", "groom", "loaf", "sleep", "stretch", "play"]) {
      expect(seen.has(activity)).toBe(true);
    }
    const of = (...names: string[]) => names.reduce((sum, name) => sum + (time.get(name) ?? 0), 0);
    expect(of("sit", "groom", "knead", "loaf", "sleep", "stretch")).toBeGreaterThan(
      of("stroll", "play", "zoom", "leap") * 1.5,
    );
    expect(of("sleep")).toBeGreaterThan(50);
    expect(CAT_ACTIVITIES).toContain("purr");
  });

  it("purrs when petted, a heart first, and keeps purring while petted again", () => {
    const mind = newCatMind();
    pet(mind);
    expect(mind.activity).toBe("purr");
    expect(mind.say).toBe("heart");
    mind.say = undefined;
    mind.left = 0.5;
    pet(mind, 2);
    expect(mind.left).toBe(2);
    expect(mind.say).toBeUndefined();
  });

  it("sleeps through a toy flying by, but drops everything else for it", () => {
    const flying = toyAt(150, { vx: 300 });
    const asleep = newCatMind();
    beginCat(asleep, "sleep", 30);
    live(asleep, 0.1, { toy: flying });
    expect(asleep.activity).toBe("sleep");
    const sitting = newCatMind();
    beginCat(sitting, "sit", 30);
    const { said } = live(sitting, 0.1, { toy: flying });
    expect(sitting.activity).toBe("play");
    expect(said.has("surprise")).toBe(true);
  });

  it("at play, runs to its toy and swats it, rather than walking past", () => {
    const mind = newCatMind();
    beginCat(mind, "play", 20);
    const toy = toyAt(260);
    const { walker, swats } = live(mind, 4, { toy });
    expect(Math.abs(centerX(toy) - (walker.x + body.width / 2))).toBeLessThan(30);
    expect(swats).toBeGreaterThan(1);
  });

  it("wanting to play with no toy near, asks for one", () => {
    const mind = newCatMind();
    mind.left = 0;
    let asked = false;
    for (let seed = 1; seed < 200 && !asked; seed++) {
      const fresh = newCatMind();
      fresh.left = 0;
      thinkCat(
        fresh,
        {
          walker: Object.assign(newWalker(100, 182, body), { mode: "ground" as const }),
          body,
          world: room(),
          view,
          random: seeded(seed),
        },
        STEP,
      );
      asked = fresh.activity === "play" && fresh.wantsToy;
    }
    expect(asked).toBe(true);
  });

  it("watches a toy in the visitor's hand rather than chasing it", () => {
    const mind = newCatMind();
    beginCat(mind, "play", 20);
    const { walker } = live(mind, 1, { toy: toyAt(300, { y: 100, held: true }) });
    expect(walker.x).toBeCloseTo(100, 0);
    expect(walker.face).toBe(1);
    expect(mind.glanceY).toBe(-1);
  });

  it("comes over to a resting pointer to ask for a pet, then sits by it", () => {
    const mind = newCatMind();
    beginCat(mind, "beg", 20);
    const { walker } = live(mind, 5, { pointer: { x: 300, y: 180, still: 3 } });
    expect(Math.abs(300 - (walker.x + body.width / 2))).toBeLessThan(20);
    // Sitting down by it, no longer walking.
    expect(Math.abs(walker.vx)).toBeLessThan(8);
    expect(walker.rig.chest.y).toBeLessThan(walker.rig.hip.y - 3);
  });
});

describe("getting around", () => {
  const tall: Rect = { x: 0, y: 0, width: 400, height: 1000 };

  /** A cat strolling about a world for `seconds`: how often it turned, and where it went. */
  const roam = (world: World, x: number, y: number, seconds: number, seed = 3) => {
    const mind = newCatMind();
    const walker = newWalker(x, y, body);
    for (let t = 0; t < 1; t += STEP) stepWalker(walker, STILL_INPUT, world, body, STEP);
    beginCat(mind, "stroll", Infinity);
    const random = seeded(seed);
    let face = walker.face;
    let turns: number[] = [];
    let mostTurns = 0;
    let highest = walker.y;
    let lowest = walker.y;
    for (let t = 0; t < seconds; t += STEP) {
      const input = thinkCat(mind, { walker, body, world, view: tall, random }, STEP);
      carry(walker, carriageOf(walker, mind), STEP);
      stepWalker(walker, input, world, mind.hurry ? catBody(1, 190) : body, STEP);
      if (walker.face !== face) turns.push(t);
      face = walker.face;
      turns = turns.filter((at) => at > t - 1);
      mostTurns = Math.max(mostTurns, turns.length);
      if (walker.mode === "ground") {
        highest = Math.min(highest, walker.y);
        lowest = Math.max(lowest, walker.y);
      }
      // Strolling for good: every activity it picks is a stroll again.
      if (mind.activity !== "stroll" && mind.activity !== "leap")
        beginCat(mind, "stroll", Infinity);
    }
    return { walker, mostTurns, highest, lowest };
  };

  it("never turns back and forth on a perch narrower than itself, and hops down from it", () => {
    const post = roomWith([{ x: 190, y: 400, width: 20, height: 500 }], 400, 900);
    const { mostTurns, lowest } = roam(post, 186, 370, 30);
    expect(mostTurns).toBeLessThanOrEqual(3);
    expect(lowest + body.height).toBeCloseTo(900, 0);
  });

  it("high on the screen, heads for a way down without wavering between two edges as near", () => {
    // A ledge near the top of the view, the cat in its very middle.
    const ledge = roomWith([{ x: 150, y: 120, width: 100, height: 10 }], 400, 900);
    const { mostTurns, lowest } = roam(ledge, 186, 90, 6);
    expect(mostTurns).toBeLessThanOrEqual(2);
    expect(lowest).toBeGreaterThan(120);
  });

  it("hops down now and then to an element lower in view, rather than always turning back", () => {
    const shelf = roomWith([{ x: 100, y: 500, width: 200, height: 10 }], 400, 900);
    const { lowest } = roam(shelf, 180, 470, 60);
    expect(lowest + body.height).toBeCloseTo(900, 0);
  });

  it("leaps up now and then onto a higher element nearby, even one it never bumps into", () => {
    // A shelf floating over the floor: walking about, it would only ever pass under it.
    const step = roomWith([{ x: 220, y: 800, width: 180, height: 10 }], 400, 900);
    const { highest } = roam(step, 40, 870, 60);
    // Standing on the step's top (within a pixel), not just jumping past it.
    expect(Math.abs(highest + body.height - 800)).toBeLessThanOrEqual(1);
  });

  it("takes no crack it would not fit through for a way down", () => {
    // A ledge with a 4px crack in it just right of the cat; the real way down is the far left.
    const cracked = roomWith(
      [
        { x: 60, y: 500, width: 170, height: 10 },
        { x: 234, y: 500, width: 160, height: 10 },
      ],
      400,
      900,
    );
    const walker = newWalker(196, 500 - body.height, body);
    walker.mode = "ground";
    expect(nearestEdge(cracked, body, walker)).toBe(-1);
    // Over a gap it fits through, that is the way.
    const gap = roomWith(
      [
        { x: 60, y: 500, width: 170, height: 10 },
        { x: 270, y: 500, width: 124, height: 10 },
      ],
      400,
      900,
    );
    expect(nearestEdge(gap, body, walker)).toBe(1);
  });

  it("finds a place to leap up to ahead, with room to stand there", () => {
    const step = roomWith([{ x: 220, y: 800, width: 180, height: 100 }], 400, 900);
    const walker = newWalker(150, 900 - body.height, body);
    walker.mode = "ground";
    const perch = perchAhead(step, body, walker, 1, 140, 150);
    expect(perch?.y).toBe(800);
    expect(perch?.x).toBeGreaterThan(220);
    expect(perchAhead(step, body, walker, -1, 140, 150)).toBeUndefined();
    // Too high to leap to.
    expect(perchAhead(step, body, walker, 1, 60, 150)).toBeUndefined();
    // Not from right under a shelf.
    const shelf = roomWith([{ x: 100, y: 800, width: 300, height: 10 }], 400, 900);
    expect(perchAhead(shelf, body, walker, 1, 140, 150)).toBeUndefined();
  });
});

describe("cats on stage", () => {
  it("drop back into view when the visitor scrolls away; the toys they left stay put", () => {
    const scene = sceneOf();
    const world = roomWith(
      [
        { x: 0, y: 190, width: 400, height: 10 },
        { x: 0, y: 1150, width: 400, height: 10 },
      ],
      400,
      2000,
    );
    const cat = scene.addCat({ cast: CAST, x: 100, y: 150 });
    const toy = scene.addToy(YARN, 300, 170, { cast: CAST });
    run(scene, world, 0.5);
    const below: Rect = { x: 0, y: 1000, width: 400, height: 200 };
    run(scene, world, 3, { view: below });
    expect(cat.walker.y).toBeGreaterThan(1000);
    expect(toy.y).toBeLessThan(400);
  });

  it("pulls a toy out to play with, swats it about, and leaves it to fade once done", () => {
    const scene = sceneOf();
    const cat = scene.addCat({ cast: CAST, x: 100, y: 160 });
    run(scene, room(), 0.3);
    beginCat(cat.mind, "play", 4);
    cat.mind.wantsToy = true;
    run(scene, room(), 0.1);
    const toy = scene.toys.find((toy) => toy.owner === cat.key);
    expect(toy).toBeDefined();
    expect(TOYS).toContain(toy?.kind);
    expect(cat.toy).toBe(toy?.key);
    expect(toy?.life).toBe(Infinity);
    let moved = 0;
    const start = toy?.x ?? 0;
    run(scene, room(), 3.5, {}, () => {
      moved = Math.max(moved, Math.abs((toy?.x ?? 0) - start));
    });
    expect(moved).toBeGreaterThan(20);
    // Done playing (whatever comes next), it leaves the toy lying.
    beginCat(cat.mind, "sit", 60);
    run(scene, room(), 0.1);
    expect(cat.toy).toBeUndefined();
    expect(Number.isFinite(toy?.life)).toBe(true);
    expect(scene.toys).toContain(toy);
    run(scene, room(), 25);
    expect(scene.toys).not.toContain(toy);
  });

  it("keeps at most three of its toys around", () => {
    const scene = sceneOf();
    const cat = scene.addCat({ cast: CAST, x: 100, y: 160 });
    for (let i = 0; i < 5; i++) {
      beginCat(cat.mind, "play", 1);
      cat.mind.wantsToy = true;
      run(scene, room(), 0.05);
    }
    expect(scene.toys.filter((toy) => toy.owner === cat.key)).toHaveLength(3);
  });

  it("a toy left behind lingers when the visitor picks it up", () => {
    const scene = sceneOf();
    const toy = scene.addToy(YARN, 100, 180, { cast: CAST });
    toy.life = 2;
    run(scene, room(), 1);
    expect(scene.grab(toy.x + 5, toy.y + 5, 0)).toBe(true);
    scene.release(0.05);
    expect(toy.life).toBeGreaterThan(toy.age + 10);
    // A placed toy, there for good, stays for good.
    const placed = scene.addToy(MOUSE, 200, 180, { cast: CAST });
    scene.grab(placed.x + 5, placed.y + 3, 1);
    scene.release(1.05);
    expect(placed.life).toBe(Infinity);
  });

  it("purrs while the pointer strokes it, and not when the pointer only rests on it", () => {
    const scene = sceneOf();
    const cat = scene.addCat({ cast: CAST, x: 100, y: 160 });
    run(scene, room(), 0.5);
    beginCat(cat.mind, "sit", 30);
    const over = { x: centerX(cat.box), y: cat.box.y + cat.box.height / 2 };
    run(scene, room(), 1, { pointer: { ...over, still: 3 } });
    expect(cat.mind.activity).toBe("sit");
    run(scene, room(), 0.4, { pointer: { ...over, still: 0.05 } });
    expect(cat.mind.activity).toBe("purr");
  });

  it("a click pets it; picked up and thrown, it lands on its feet", () => {
    const scene = sceneOf();
    const cat = scene.addCat({ cast: CAST, x: 100, y: 160 });
    run(scene, room(), 0.5);
    beginCat(cat.mind, "sit", 30);
    const x = centerX(cat.box);
    const y = cat.box.y + 4;
    expect(scene.grab(x, y, 0)).toBe(true);
    expect(cat.walker.mode).toBe("held");
    scene.release(0.05);
    expect(cat.mind.activity).toBe("purr");
    expect(cat.bubble?.kind).toBe("heart");

    scene.grab(centerX(cat.box), cat.box.y + 4, 1);
    for (let i = 1; i <= 6; i++) scene.drag(x + i * 30, y - i * 10, 1 + i * 0.02);
    run(scene, room(), 0.1);
    expect(cat.walker.mode).toBe("held");
    scene.release(1.14);
    expect(cat.walker.mode).toBe("air");
    expect(cat.walker.vx).toBeGreaterThan(300);
    run(scene, room(), 2.5);
    // On its feet: both ends standing, level, the right way up.
    expect(cat.walker.mode).toBe("ground");
    expect(cat.walker.hipGround).toBe(200);
    expect(cat.walker.chestGround).toBe(200);
    expect(cat.walker.rig.head.y).toBeLessThan(cat.walker.rig.chest.y);
    expect(Math.sign(cat.walker.roll)).toBe(cat.walker.face);
  });

  it("under reduced motion it lies still, and petting still makes it purr a while", () => {
    const scene = sceneOf();
    const cat = scene.addCat({ cast: CAST, x: 100, y: 160 });
    run(scene, room(), 0.5);
    scene.calm = true;
    expect(cat.mind.activity).toBe("loaf");
    // It lies down where it is, and then nothing of it moves.
    run(scene, room(), 2);
    expect(cat.walker.resting).toBe(true);
    const at = { ...cat.walker.rig.hip };
    run(scene, room(), 3);
    expect(cat.walker.rig.hip.x).toBe(at.x);
    expect(cat.walker.rig.hip.y).toBe(at.y);
    pet(cat.mind, 1);
    run(scene, room(), 0.5);
    expect(cat.mind.activity).toBe("purr");
    run(scene, room(), 1);
    expect(cat.mind.activity).toBe("loaf");
  });

  it("leave the page with their component", () => {
    const scene = sceneOf();
    const cat = scene.addCat({ cast: CAST, x: 100, y: 160 });
    scene.addCat({ cast: "other", x: 200, y: 160 });
    expect(scene.has(cat.key)).toBe(true);
    scene.removeCast(CAST);
    expect(scene.cats).toHaveLength(1);
    expect(scene.has(cat.key)).toBe(false);
  });
});

describe("drawing a cat", () => {
  /** A cat on a floor, settled into what `setup` has it do. */
  const settled = (coat: string, setup: (mind: CatMind) => void, seconds = 2) => {
    const mind = newCatMind();
    setup(mind);
    const walker = newWalker(100, 200 - body.height, body);
    for (let t = 0; t < seconds; t += STEP) {
      carry(walker, carriageOf(walker, mind), STEP);
      stepWalker(walker, STILL_INPUT, room(), body, STEP);
    }
    return { walker, mind, coat: coatOf(coat) };
  };

  it("draws every coat in every stance in its colors, a light rim round it, the pen left as found", () => {
    for (const coat of COATS) {
      for (const activity of [
        "stroll",
        "sit",
        "groom",
        "knead",
        "loaf",
        "sleep",
        "stretch",
      ] as const) {
        const cat = settled(coat.name, (mind) => beginCat(mind, activity, Infinity));
        const recording = recordingPen();
        const pose = catPoseOf({ key: "c", walker: cat.walker, mind: cat.mind, time: 1 });
        drawCat(recording.pen, cat.walker, body, cat.coat, pose);
        expect(recording.depth()).toBe(0);
        expect(recording.colors.has(coat.fur)).toBe(true);
        expect(recording.colors.has(HALO)).toBe(true);
      }
    }
  });

  it("carries itself by what it does: low in a loaf, its front high sitting, its rump high stretching", () => {
    const height = (part: { y: number }) => 200 - part.y;
    const loaf = settled("ginger", (mind) => beginCat(mind, "loaf", Infinity)).walker.rig;
    expect(height(loaf.hip)).toBeLessThan(7);
    expect(height(loaf.chest)).toBeLessThan(7);
    const sit = settled("ginger", (mind) => beginCat(mind, "sit", Infinity)).walker.rig;
    expect(height(sit.chest)).toBeGreaterThan(height(sit.hip) + 5);
    expect(height(sit.head)).toBeGreaterThan(18);
    const stretch = settled("ginger", (mind) => beginCat(mind, "stretch", Infinity)).walker.rig;
    expect(height(stretch.hip)).toBeGreaterThan(height(stretch.chest) + 3);
    const asleep = settled("ginger", (mind) => beginCat(mind, "sleep", Infinity), 3).walker;
    // Its head down on the ground, and the whole of it at rest: no longer simulated.
    expect(height(asleep.rig.head)).toBeLessThan(6.5);
    expect(asleep.resting).toBe(true);
  });

  it("looks the part: asleep with its eyes shut, purring with happy eyes, pouncing wide-eyed, yawning", () => {
    const look = (setup: (mind: CatMind) => void) => {
      const cat = settled("ginger", setup, 0.5);
      return catPoseOf({ key: "c", walker: cat.walker, mind: cat.mind, time: 1 });
    };
    expect(look((mind) => beginCat(mind, "sleep", 9))).toMatchObject({ eyes: "shut", purr: 0 });
    expect(look((mind) => pet(mind))).toMatchObject({ eyes: "happy", purr: 1 });
    expect(
      look((mind) => {
        beginCat(mind, "play", 9);
        mind.crouch = 0.5;
      }),
    ).toMatchObject({ eyes: "wide" });
    expect(look((mind) => (mind.yawn = 1))).toMatchObject({ mouth: "open", eyes: "shut" });
    expect(look((mind) => (mind.startled = 1))).toMatchObject({ ears: 1, puff: 1 });
  });
});
