/**
 * Rain: streaks fall with the wind and meet the page.
 *
 * - drops splash on what they hit, and water runs: along a ledge to its end, down the side of
 *   the box (around a rounded corner too), and drips from the bottom corner (`drip`);
 * - on flat tops it gathers into shallow, glossy puddles that ripple when hit (`puddles`);
 * - on pictures it beads like rain on a window: beads grow, merge, and the heavy ones run down,
 *   leaving a trail of small ones (`beads`);
 * - on snow it falls as sleet and wears it down.
 *
 * Under reduced motion nothing falls: the puddles and the beads on the pictures lie still.
 */
import { ink, type Rgba } from "../core/color";
import { clamp, smoothstep } from "../core/numbers";
import { between, chance, seeded, type Random } from "../core/random";
import type { Pane } from "../page/reader";
import type { RainSettings } from "./settings";
import type { Frame, Weather } from "../stage/frame";
import type { Ground } from "../stage/ground";
import { roundedPath } from "./paint";
import { canGoOver, runDownWall } from "./runlet";

/** Drops on screen at full strength, per 1000 px of width. */
const DROPS_PER_1000 = 240;
/** The most water runners at once, and the length of each one's trail, in points. */
const MOST_RUNNERS = 140;
const TRAIL = 22;
/** How far water runs between two points of its trail, px. */
const TRAIL_STEP = 3;
/** The deepest puddle, px, and the shortest ledge that holds one, px. */
const PUDDLE_DEEPEST = 2.4;
const PUDDLE_SHORTEST = 36;
/** A wet streak, in stretches from its tail: where each starts, and how strong its film and glint are. */
const STREAK = [
  [0, 0.1, 0.12],
  [0.4, 0.12, 0.16],
  [0.75, 0.14, 0.22],
] as const;
/** How strong a ripple is drawn at each third of its life. */
const RIPPLE_AGES = [0.45, 0.28, 0.12] as const;
/** Beads per square px of a pane, at most, and the size from which a bead runs down. */
const BEADS_PER_PX = 1 / 420;
const BEAD_RUNS = 3.4;

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  near: boolean;
}

interface Splash {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
}

/** Water running on the page. */
export interface Runner {
  mode: "ledge" | "wall" | "hang" | "fall";
  /** On a ledge: the rest it is on, and the way it goes. */
  rest: number;
  side: -1 | 1;
  x: number;
  y: number;
  vy: number;
  speed: number;
  /** Seconds it holds still (water runs in fits and starts), or hangs before dropping. */
  wait: number;
  size: number;
  trail: number[];
}

interface Bead {
  x: number;
  y: number;
  r: number;
  vy: number;
  wait: number;
  running: boolean;
  trail: number[];
}

interface PaneBeads {
  pane: Pane;
  beads: Bead[];
  random: Random;
}

/**
 * The color of water as the start of an `rgba(` ink, to be given its opacity: the page's own
 * color for the rain, or a blue that shows on a light or a dark page.
 */
export const waterInk = (light: boolean, tint?: Rgba): string => {
  if (tint === undefined) return light ? "rgba(70, 120, 185," : "rgba(190, 220, 255,";
  return `rgba(${Math.round(tint[0])}, ${Math.round(tint[1])}, ${Math.round(tint[2])},`;
};

export class RainWeather implements Weather<RainSettings> {
  readonly drops: Drop[] = [];
  readonly splashes: Splash[] = [];
  readonly ripples: Ripple[] = [];
  readonly runners: Runner[] = [];
  #panes = new WeakMap<Element, PaneBeads>();
  #ground: Ground | undefined;
  #puddled = new Uint8Array(0);
  /** The bead drawn once, and again when its color changes. */
  #beadImage: { key: string; image: HTMLCanvasElement } | undefined;
  #shown: PaneBeads[] = [];

  get busy(): boolean {
    return (
      this.drops.length > 0 ||
      this.splashes.length > 0 ||
      this.runners.length > 0 ||
      this.ripples.length > 0
    );
  }

  reread(ground: Ground): void {
    this.#ground = ground;
    // Water on a ledge finds its rest on the new reading; water on a wall or in the air runs on.
    const { relief } = ground;
    for (let i = this.runners.length - 1; i >= 0; i--) {
      const runner = this.runners[i]!;
      if (runner.mode !== "ledge") continue;
      const column = Math.floor((runner.x - relief.left) / relief.cell);
      const rest = relief.nearest(column, Math.round((runner.y - relief.top) / relief.cell), 4);
      if (rest >= 0) runner.rest = rest;
      else this.runners.splice(i, 1);
    }
    this.#puddled = new Uint8Array(ground.relief.ledgeStart.length);
  }

  clear(ground: Ground | undefined): void {
    this.drops.length = 0;
    this.splashes.length = 0;
    this.ripples.length = 0;
    this.runners.length = 0;
    this.#panes = new WeakMap();
    this.#shown = [];
    this.#puddled.fill(0);
    ground?.water.fill(0);
  }

  /** Whether a ledge holds a puddle: the flat top of a box, long enough, not the floor of a frame. */
  #holds(ground: Ground, ledge: number): boolean {
    const { relief } = ground;
    return (
      relief.floor[ledge] !== 1 &&
      relief.font[relief.ledgeStart[ledge]!] === 0 &&
      relief.flat(ledge) &&
      relief.lengthOf(ledge) * relief.cell >= PUDDLE_SHORTEST
    );
  }

  step(frame: Frame, settings: RainSettings): void {
    const ground = frame.ground;
    if (ground !== this.#ground) this.reread(ground);
    const amount = settings.amount * frame.strength;
    this.#puddles(frame, settings, amount);
    this.#beads(frame, settings, amount);
    if (frame.calm) {
      this.drops.length = 0;
      this.splashes.length = 0;
      this.ripples.length = 0;
      this.runners.length = 0;
      return;
    }
    this.#rain(frame, settings, amount);
    this.#run(frame);
  }

  #rain(frame: Frame, settings: RainSettings, amount: number) {
    const { dt, view, random, ground } = frame;
    const drops = this.drops;
    const most = Math.round((DROPS_PER_1000 * view.width * amount) / 1000);
    const slant = frame.wind * 1.4;
    const fresh = drops.length === 0;
    for (
      let n = 0;
      n < Math.min(most - drops.length, fresh ? most : Math.ceil(most * dt * 2) + 1);
      n++
    ) {
      const near = chance(random, 0.65);
      const vy = near ? between(random, 900, 1200) : between(random, 650, 850);
      const spread = Math.abs(slant) * (view.height / vy);
      drops.push({
        x: view.x - (slant > 0 ? spread : 0) + random() * (view.width + spread),
        y: fresh ? view.y + random() * view.height : view.y - between(random, 10, 120),
        vx: slant,
        vy,
        length: near ? between(random, 14, 26) : between(random, 8, 14),
        near,
      });
    }
    const bottom = view.y + view.height + 30;
    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i]!;
      const before = drop.y;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      let gone = drop.y > bottom;
      if (!gone && drop.near) {
        const rest = ground.landing(drop.x, before, drop.y);
        if (rest >= 0) {
          gone = true;
          this.#land(frame, settings, rest, drop.x);
        }
      }
      if (gone) {
        drops[i] = drops[drops.length - 1]!;
        drops.pop();
      }
    }
    if (drops.length > most + 30) drops.length = Math.max(0, most);

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const bit = this.splashes[i]!;
      bit.age += dt;
      bit.vy += 900 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      if (bit.age >= bit.life) {
        this.splashes[i] = this.splashes[this.splashes.length - 1]!;
        this.splashes.pop();
      }
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const ripple = this.ripples[i]!;
      ripple.age += dt;
      if (ripple.age > 0.6) {
        this.ripples[i] = this.ripples[this.ripples.length - 1]!;
        this.ripples.pop();
      }
    }
  }

  /** A drop meets a rest: it splashes, wears the snow, fills a puddle, and may start to run. */
  #land(frame: Frame, settings: RainSettings, rest: number, x: number) {
    const { random, ground } = frame;
    const { relief } = ground;
    const top = ground.topOf(rest);
    if (ground.snow.depth[rest]! > 0) {
      ground.snow.depth[rest] = Math.max(0, ground.snow.depth[rest]! - 0.08);
    }
    if (this.splashes.length < 240) {
      for (let n = 0; n < 2; n++) {
        this.splashes.push({
          x,
          y: top - 0.5,
          vx: between(random, -70, 70),
          vy: between(random, -170, -70),
          age: 0,
          life: between(random, 0.18, 0.32),
        });
      }
    }
    const ledge = relief.ledgeOf[rest]!;
    const pooled = settings.puddles && this.#holds(ground, ledge);
    if (pooled) {
      ground.water[rest] = Math.min(PUDDLE_DEEPEST, ground.water[rest]! + 0.3);
      if (ground.water[rest]! > 0.3 && this.ripples.length < 60) {
        this.ripples.push({ x, y: top, age: 0 });
      }
    }
    if (!settings.drip || this.runners.length >= MOST_RUNNERS) return;
    // Water is seen running on boxes only: along the outline of a letter it would blur the text.
    // Nor does it run on the floor inside a frame.
    if (relief.font[rest]! > 0 || relief.floor[ledge] === 1) return;
    // Near the end of a ledge the water runs off; elsewhere most of it soaks in or pools.
    const along = relief.along[rest]!;
    const length = relief.lengthOf(ledge);
    const toEnd = Math.min(along, length - 1 - along) * relief.cell;
    if (!chance(random, toEnd < 60 ? 0.6 : pooled ? 0 : 0.06)) return;
    this.runners.push({
      mode: "ledge",
      rest,
      side: along < length / 2 ? -1 : 1,
      x: relief.x(rest),
      y: top,
      vy: 0,
      speed: between(random, 40, 80),
      wait: 0,
      size: between(random, 1.4, 2.2),
      trail: [],
    });
  }

  #run(frame: Frame) {
    const { dt, random, ground, view } = frame;
    const { relief } = ground;
    const grid = relief.grid;
    const runners = this.runners;
    for (let i = runners.length - 1; i >= 0; i--) {
      const runner = runners[i]!;
      let gone = false;
      if (runner.wait > 0 && runner.mode !== "hang") {
        runner.wait -= dt;
      } else if (runner.mode === "ledge") {
        let distance = runner.speed * dt;
        while (distance > 0 && runner.mode === "ledge") {
          const next = runner.side > 0 ? relief.rightOf[runner.rest]! : relief.leftOf[runner.rest]!;
          if (next >= 0) {
            runner.rest = next;
            runner.x = relief.x(next);
            runner.y = ground.topOf(next);
            distance -= relief.cell;
            continue;
          }
          // The end of the ledge: over the edge, unless a wall rises there.
          const column = relief.column[runner.rest]!;
          const row = relief.row[runner.rest]!;
          if (!canGoOver(grid, column, row, runner.side)) {
            gone = true;
            break;
          }
          runner.mode = "wall";
          runner.x = relief.x(runner.rest) + runner.side * relief.cell;
          runner.y = relief.y(runner.rest) + relief.cell / 2;
          runner.speed = between(random, 45, 110);
        }
      } else if (runner.mode === "wall") {
        const step = runDownWall(grid, runner.x, runner.y, runner.side, runner.speed * dt);
        runner.x = step.x;
        runner.y = step.y;
        if (step.next === "hang") {
          runner.mode = "hang";
          runner.wait = between(random, 0.35, 1.1);
        } else if (step.next === "ledge") {
          const column = Math.floor((step.x - relief.left) / relief.cell);
          const rest = relief.nearest(column, Math.round((step.y - relief.top) / relief.cell), 4);
          if (rest < 0) gone = true;
          else {
            runner.mode = "ledge";
            runner.rest = rest;
          }
        } else if (chance(random, dt * 1.5)) {
          // Water runs in fits and starts.
          runner.wait = between(random, 0.05, 0.3);
        }
      } else if (runner.mode === "hang") {
        runner.wait -= dt;
        runner.size = Math.min(3.2, runner.size + dt * 2);
        if (runner.wait <= 0) {
          runner.mode = "fall";
          runner.vy = 20;
        }
      } else {
        const before = runner.y;
        runner.vy += 1100 * dt;
        runner.y += runner.vy * dt;
        const rest = ground.landing(runner.x, before, runner.y);
        if (rest >= 0 || runner.y > view.y + view.height + 40) {
          if (rest >= 0 && this.splashes.length < 240) {
            this.splashes.push({
              x: runner.x,
              y: ground.topOf(rest),
              vx: between(random, -40, 40),
              vy: between(random, -110, -50),
              age: 0,
              life: 0.25,
            });
          }
          gone = true;
        }
      }
      const trail = runner.trail;
      if (!gone && runner.mode !== "fall") {
        // A point of the trail for every few px it runs, and the trail dries from its tail.
        const length = trail.length;
        if (
          length < 2 ||
          Math.abs(runner.x - trail[length - 2]!) + Math.abs(runner.y - trail[length - 1]!) >=
            TRAIL_STEP
        ) {
          trail.push(runner.x, runner.y);
          if (trail.length > TRAIL * 2) trail.splice(0, 2);
        } else if (runner.mode === "hang" && length > 2 && chance(random, dt * 12)) {
          trail.splice(0, 2);
        }
      } else if (trail.length > 0 && chance(random, dt * 24)) {
        trail.splice(0, 2);
      }
      if (gone || runner.y < view.y - 400 || runner.y > view.y + view.height + 400) {
        runners[i] = runners[runners.length - 1]!;
        runners.pop();
      }
    }
  }

  #puddles(frame: Frame, settings: RainSettings, amount: number) {
    const { ground, ledges, dt, calm } = frame;
    const { relief } = ground;
    const water = ground.water;
    for (const ledge of ledges) {
      if (!this.#holds(ground, ledge)) continue;
      if (!settings.puddles) {
        for (let rest = relief.ledgeStart[ledge]!; rest >= 0; rest = relief.rightOf[rest]!) {
          water[rest] = 0;
        }
        continue;
      }
      // Under reduced motion, or the first time a ledge is seen in the rain, it holds its puddle.
      if (this.#puddled[ledge] !== 1 && (calm || amount > 0.05)) {
        this.#puddled[ledge] = 1;
        if (calm) this.#pool(ground, ledge, 1.4 * clamp(amount * 1.5, 0, 1));
      }
      // Water levels out, drains off the ends a little, and dries when the rain stops.
      const dry = (amount > 0.05 ? 0.008 : 0.25) * dt;
      let rest = relief.ledgeStart[ledge]!;
      while (rest >= 0) {
        const next = relief.rightOf[rest]!;
        if (next >= 0) {
          const a = ground.topOf(rest);
          const b = ground.topOf(next);
          const move = (b - a) * 0.25;
          if (move > 0) {
            const given = Math.min(water[rest]!, move);
            water[rest] = water[rest]! - given;
            water[next] = water[next]! + given;
          } else if (move < 0) {
            const given = Math.min(water[next]!, -move);
            water[next] = water[next]! - given;
            water[rest] = water[rest]! + given;
          }
        }
        if (!calm) water[rest] = Math.max(0, water[rest]! - dry);
        rest = next;
      }
      for (const end of [relief.ledgeStart[ledge]!, relief.ledgeEnd[ledge]!]) {
        if (water[end]! > 0.3) water[end] = water[end]! - (water[end]! - 0.3) * 0.2;
      }
    }
  }

  /** Fills a ledge with a still puddle: the middle full, shallowing toward the ends. */
  #pool(ground: Ground, ledge: number, depth: number) {
    const { relief } = ground;
    const length = relief.lengthOf(ledge);
    for (let rest = relief.ledgeStart[ledge]!; rest >= 0; rest = relief.rightOf[rest]!) {
      const t = relief.along[rest]! / Math.max(1, length - 1);
      ground.water[rest] = depth * smoothstep(0, 0.12, t) * smoothstep(0, 0.12, 1 - t);
    }
  }

  #beads(frame: Frame, settings: RainSettings, amount: number) {
    const { reading, view, dt, calm } = frame;
    this.#shown = [];
    if (!settings.beads) return;
    for (const pane of reading.panes) {
      const { rect } = pane;
      if (rect.y > view.y + view.height || rect.y + rect.height < view.y) continue;
      if (rect.x > view.x + view.width || rect.x + rect.width < view.x) continue;
      let held = this.#panes.get(pane.element);
      if (held === undefined) {
        held = { pane, beads: [], random: seeded(Math.round(rect.width * 7 + rect.height * 13)) };
        this.#panes.set(pane.element, held);
      }
      // The pane may have moved or changed size: the beads keep their place on it.
      if (held.pane !== pane) {
        const sx = rect.width / held.pane.rect.width;
        const sy = rect.height / held.pane.rect.height;
        for (const bead of held.beads) {
          bead.x *= sx;
          bead.y *= sy;
        }
        held.pane = pane;
      }
      this.#shown.push(held);
      const most = Math.min(320, Math.round(rect.width * rect.height * BEADS_PER_PX));
      const { beads, random } = held;
      if (calm) {
        // A still window after the rain: beads where they lie, none running.
        while (beads.length < most * 0.7 * clamp(amount * 1.5, 0, 1)) {
          this.#bead(held, between(random, 0.6, 2.8));
        }
        for (const bead of beads) bead.running = false;
        continue;
      }
      // New beads land; the window dries slowly when the rain has stopped.
      const landing = rect.width * rect.height * amount * 0.0016 * dt;
      for (let n = 0; n < Math.floor(landing) + (chance(random, landing % 1) ? 1 : 0); n++) {
        if (beads.length < most)
          this.#bead(held, between(random, 0.7, 1) * between(random, 1, 3.2));
      }
      if (amount < 0.05) {
        for (let i = beads.length - 1; i >= 0; i--) {
          const bead = beads[i]!;
          bead.r -= dt * 0.25;
          if (bead.r < 0.4) beads.splice(i, 1);
        }
      }
      for (let i = beads.length - 1; i >= 0; i--) {
        const bead = beads[i];
        if (bead === undefined || !bead.running) continue;
        if (bead.wait > 0) {
          bead.wait -= dt;
          continue;
        }
        bead.vy = Math.min(140, bead.vy + 260 * dt);
        const moved = bead.vy * dt;
        bead.y += moved;
        bead.x += Math.sin(bead.y * 0.09 + bead.r) * 0.15;
        bead.trail.push(bead.x, bead.y);
        if (bead.trail.length > 40) bead.trail.splice(0, 2);
        // It leaves small beads behind, and shrinks a little doing so.
        if (chance(random, moved * 0.05) && beads.length < most) {
          beads.push({
            x: bead.x + between(random, -1, 1),
            y: bead.y - bead.r * 1.6,
            r: between(random, 0.5, 1.1),
            vy: 0,
            wait: 0,
            running: false,
            trail: [],
          });
          bead.r = Math.max(2.2, bead.r - 0.06);
        }
        if (chance(random, dt * 2.5)) bead.wait = between(random, 0.05, 0.5);
        // It takes up the beads in its way.
        for (let j = beads.length - 1; j >= 0; j--) {
          const other = beads[j]!;
          if (other === bead || other.running) continue;
          if (Math.hypot(other.x - bead.x, other.y - bead.y) < bead.r + other.r * 0.8) {
            bead.r = Math.min(6, Math.hypot(bead.r, other.r));
            beads[j] = beads[beads.length - 1]!;
            beads.pop();
          }
        }
        if (bead.y - bead.r > rect.height) {
          const at = beads.indexOf(bead);
          if (at >= 0) beads.splice(at, 1);
        }
      }
    }
  }

  /** A new bead lands on a pane, merging with any it touches. */
  #bead(held: PaneBeads, r: number) {
    const { pane, beads, random } = held;
    const bead: Bead = {
      x: random() * pane.rect.width,
      y: random() * pane.rect.height,
      r,
      vy: 0,
      wait: 0,
      running: false,
      trail: [],
    };
    for (let j = beads.length - 1; j >= 0; j--) {
      const other = beads[j]!;
      if (Math.hypot(other.x - bead.x, other.y - bead.y) < (bead.r + other.r) * 0.85) {
        const total = bead.r ** 2 + other.r ** 2;
        bead.x = (bead.x * bead.r ** 2 + other.x * other.r ** 2) / total;
        bead.y = (bead.y * bead.r ** 2 + other.y * other.r ** 2) / total;
        bead.r = Math.sqrt(total);
        beads[j] = beads[beads.length - 1]!;
        beads.pop();
      }
    }
    if (bead.r >= BEAD_RUNS) {
      bead.running = true;
      bead.wait = between(random, 0, 0.6);
    }
    beads.push(bead);
  }

  draw(pen: CanvasRenderingContext2D, frame: Frame, settings: RainSettings): void {
    const { light } = frame.reading;
    const { tint } = frame;
    // The color of water: the page's own for it, or a blue that shows on the page.
    const water = waterInk(light, tint);
    // Water lying on a page the rain is leaving fades as it dries, and comes back with the rain.
    pen.globalAlpha = frame.lying;
    if (settings.puddles) this.#drawPuddles(pen, frame, light);
    if (settings.beads) this.#drawBeads(pen, tint);
    // Runners: a wet trail and a bead of water at its head. All of them go in a few paths.
    pen.lineCap = "round";
    pen.lineJoin = "round";
    const stretches = STREAK.map(() => new Path2D());
    const heads = new Path2D();
    const glints = new Path2D();
    for (const runner of this.runners) {
      const trail = runner.trail;
      if (trail.length >= 2) {
        // A wet streak: a thin film of water with a line of light along it, drying toward its
        // tail. Each stretch of it is drawn over the ones behind, which makes it fuller ahead.
        STREAK.forEach(([share], index) => {
          const path = stretches[index]!;
          const from = Math.min(trail.length - 2, 2 * Math.floor((trail.length / 2) * share));
          path.moveTo(trail[from]!, trail[from + 1]!);
          for (let k = from + 2; k < trail.length; k += 2) path.lineTo(trail[k]!, trail[k + 1]!);
          if (runner.mode !== "fall") path.lineTo(runner.x, runner.y);
        });
      }
      if (runner.mode !== "ledge" || trail.length > 0) {
        const stretch = runner.mode === "fall" ? 1.6 : runner.mode === "hang" ? 1.25 : 1.1;
        const size = runner.mode === "fall" ? runner.size * 0.65 : runner.size;
        heads.moveTo(runner.x + size, runner.y);
        heads.ellipse(runner.x, runner.y, size, size * stretch, 0, 0, Math.PI * 2);
        const gx = runner.x - runner.size * 0.25;
        const gy = runner.y - runner.size * 0.35;
        glints.moveTo(gx + runner.size * 0.3, gy);
        glints.arc(gx, gy, runner.size * 0.3, 0, Math.PI * 2);
      }
    }
    if (this.runners.length > 0) {
      STREAK.forEach(([, film, glint], index) => {
        pen.lineWidth = 2.2;
        pen.strokeStyle = `${water} ${film})`;
        pen.stroke(stretches[index]!);
        pen.lineWidth = 0.8;
        pen.strokeStyle = `rgba(255, 255, 255, ${glint})`;
        pen.stroke(stretches[index]!);
      });
      pen.fillStyle = `${water} 0.8)`;
      pen.fill(heads);
      pen.fillStyle = "rgba(255, 255, 255, 0.9)";
      pen.fill(glints);
    }
    pen.globalAlpha = 1;
    // Streaks of rain.
    const fade = smoothstep(0, 0.3, frame.strength);
    for (const near of [false, true]) {
      pen.beginPath();
      for (const drop of this.drops) {
        if (drop.near !== near) continue;
        const k = drop.length / Math.hypot(drop.vx, drop.vy);
        pen.moveTo(drop.x, drop.y);
        pen.lineTo(drop.x - drop.vx * k, drop.y - drop.vy * k);
      }
      pen.lineWidth = near ? 1.25 : 0.9;
      pen.strokeStyle = `${water} ${((near ? 0.6 : 0.3) * fade).toFixed(3)})`;
      pen.stroke();
    }
    pen.beginPath();
    for (const bit of this.splashes) {
      pen.moveTo(bit.x + 1, bit.y);
      pen.arc(bit.x, bit.y, 1, 0, Math.PI * 2);
    }
    pen.fillStyle = `${water} 0.6)`;
    pen.fill();
    // Ripples, the young ones stronger, in one path for each age.
    const rings = RIPPLE_AGES.map(() => new Path2D());
    for (const ripple of this.ripples) {
      const age = Math.min(
        RIPPLE_AGES.length - 1,
        Math.floor((ripple.age / 0.6) * RIPPLE_AGES.length),
      );
      const r = 2 + ripple.age * 16;
      rings[age]!.moveTo(ripple.x + r, ripple.y);
      rings[age]!.ellipse(ripple.x, ripple.y, r, r * 0.22, 0, 0, Math.PI * 2);
    }
    if (this.ripples.length > 0) {
      pen.lineWidth = 0.8;
      RIPPLE_AGES.forEach((alpha, index) => {
        pen.strokeStyle = `${water} ${alpha})`;
        pen.stroke(rings[index]!);
      });
    }
  }

  #drawPuddles(pen: CanvasRenderingContext2D, frame: Frame, light: boolean) {
    const { ground, ledges } = frame;
    const { relief } = ground;
    const xs: number[] = [];
    const ys: number[] = [];
    const bases: number[] = [];
    const surface = new Path2D();
    const body = new Path2D();
    let any = false;
    for (const ledge of ledges) {
      if (!this.#holds(ground, ledge)) continue;
      xs.length = 0;
      ys.length = 0;
      bases.length = 0;
      for (let rest = relief.ledgeStart[ledge]!; rest >= 0; rest = relief.rightOf[rest]!) {
        if (ground.water[rest]! < 0.15) {
          if (xs.length > 1) this.#puddle(surface, body, xs, ys, bases);
          xs.length = 0;
          ys.length = 0;
          bases.length = 0;
          continue;
        }
        xs.push(relief.x(rest));
        ys.push(ground.topOf(rest) + ground.snow.depth[rest]!);
        bases.push(relief.y(rest) - ground.snow.depth[rest]!);
        any = true;
      }
      if (xs.length > 1) this.#puddle(surface, body, xs, ys, bases);
    }
    if (!any) return;
    const { tint } = frame;
    pen.fillStyle =
      tint !== undefined
        ? ink(tint, 0.45)
        : light
          ? "rgba(95, 140, 200, 0.45)"
          : "rgba(150, 190, 250, 0.42)";
    pen.fill(body);
    // The light on its surface.
    pen.lineWidth = 0.8;
    pen.lineCap = "round";
    pen.strokeStyle = light ? "rgba(255, 255, 255, 0.8)" : "rgba(235, 244, 255, 0.55)";
    pen.stroke(surface);
  }

  #puddle(surface: Path2D, body: Path2D, xs: number[], ys: number[], bases: number[]) {
    const count = xs.length;
    surface.moveTo(xs[0]!, ys[0]!);
    for (let i = 1; i < count; i++) surface.lineTo(xs[i]!, ys[i]!);
    body.moveTo(xs[0]!, bases[0]!);
    for (let i = 0; i < count; i++) body.lineTo(xs[i]!, ys[i]!);
    for (let i = count - 1; i >= 0; i--) body.lineTo(xs[i]!, bases[i]!);
    body.closePath();
  }

  #drawBeads(pen: CanvasRenderingContext2D, tint: Rgba | undefined) {
    const key = tint?.join() ?? "";
    if (this.#beadImage?.key !== key) this.#beadImage = { key, image: beadSprite(tint) };
    const { image } = this.#beadImage;
    for (const { pane, beads } of this.#shown) {
      if (beads.length === 0) continue;
      const { rect, corners } = pane;
      pen.save();
      pen.beginPath();
      roundedPath(pen, rect.x, rect.y, rect.width, rect.height, corners);
      pen.clip();
      pen.translate(rect.x, rect.y);
      // The trails of running beads: a clearer streak on the glass.
      pen.lineCap = "round";
      for (const bead of beads) {
        if (!bead.running || bead.trail.length < 4) continue;
        pen.beginPath();
        pen.moveTo(bead.trail[0]!, bead.trail[1]!);
        for (let k = 2; k < bead.trail.length; k += 2)
          pen.lineTo(bead.trail[k]!, bead.trail[k + 1]!);
        pen.lineWidth = bead.r * 0.9;
        pen.strokeStyle = tint === undefined ? "rgba(255, 255, 255, 0.10)" : ink(tint, 0.2);
        pen.stroke();
      }
      for (const bead of beads) {
        const w = bead.r * 2.2;
        const h = bead.r * (bead.running ? 2.6 : 2.2);
        pen.drawImage(image, bead.x - w / 2, bead.y - h / 2, w, h);
      }
      pen.restore();
    }
  }
}

/**
 * A bead of water on glass, drawn once: clear in the middle, a dark rim at the bottom where it
 * bends the light, and a bright glint at the top.
 */
const beadSprite = (tint?: Rgba): HTMLCanvasElement => {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  if (pen === null) return canvas;
  const c = size / 2;
  const r = size / 2 - 2;
  const body = pen.createRadialGradient(c, c - r * 0.35, r * 0.1, c, c, r);
  body.addColorStop(0, "rgba(255, 255, 255, 0.10)");
  body.addColorStop(0.7, "rgba(255, 255, 255, 0.04)");
  body.addColorStop(0.8, "rgba(20, 30, 45, 0.3)");
  body.addColorStop(1, "rgba(10, 15, 25, 0.65)");
  pen.fillStyle = body;
  pen.beginPath();
  pen.arc(c, c, r, 0, Math.PI * 2);
  pen.fill();
  if (tint !== undefined) {
    // Water of a color of its own: the bead is filled with it, under its lights and its rim.
    pen.fillStyle = ink(tint, 0.4);
    pen.fill();
  }
  // The light it gathers at the bottom.
  const caught = pen.createRadialGradient(c, c + r * 0.55, 0, c, c + r * 0.55, r * 0.55);
  caught.addColorStop(0, "rgba(255, 255, 255, 0.45)");
  caught.addColorStop(1, "rgba(255, 255, 255, 0)");
  pen.fillStyle = caught;
  pen.beginPath();
  pen.arc(c, c, r * 0.92, 0, Math.PI * 2);
  pen.fill();
  // The glint.
  pen.fillStyle = "rgba(255, 255, 255, 0.95)";
  pen.beginPath();
  pen.ellipse(c - r * 0.32, c - r * 0.42, r * 0.22, r * 0.15, -0.6, 0, Math.PI * 2);
  pen.fill();
  return canvas;
};
