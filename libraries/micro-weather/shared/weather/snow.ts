/**
 * Snow: flakes fall with the wind and settle on what the page shows. Most of it is what lies:
 *
 * - caps of snow build up on the top of every letter of a heading, every box and border, and
 *   round over the corners (see `snowpack`);
 * - icicles grow under flat undersides, longest where there is air below for them;
 * - the warm pointer melts a trail through the caps and shortens the icicles, which drip;
 * - fast scrolling is wind: gusts lift snow off the tops in powdery streams;
 * - with `melt: time` the caps thaw now and then and build up again.
 *
 * Under reduced motion nothing falls: the snow lies settled and the icicles hang full grown.
 */
import { darker, ink, lighter, type Rgba } from "../core/color";
import { clamp, hash2, mix2, smoothstep } from "../core/numbers";
import { between, chance } from "../core/random";
import { anchorId, carry } from "../page/relief";
import type { SnowSettings } from "./settings";
import type { Frame, Weather } from "../stage/frame";
import type { Ground } from "../stage/ground";
import { sprite } from "./paint";

/** Flakes on screen at full strength, per 1000 px of width. */
const FLAKES_PER_1000 = 260;
/** Snow that settles evenly from the flakes not drawn, px per second at full amount. */
const SNOWFALL = 0.55;
/** Steps of settling per second. */
const SETTLE_HZ = 30;
/** Radius of the pointer's warmth, px, and how fast it melts at its center, px per second. */
const WARM_RADIUS = 34;
const WARM_RATE = 70;
/** Snow thinner than this is not drawn, px; a cap whose deepest point is below SLIGHT is not either. */
const THIN = 0.35;
const SLIGHT = 1.4;
/** A cap ends where its snow gets thinner than this, px. */
const TAPER = 1.1;
/** The longest icicle, px; icicles stand apart by about this much. */
const ICICLE_LONGEST = 30;
const ICICLE_SPACING = 15;
/** The least air below an underside for icicles to hang there, px. */
const ICICLE_ROOM = 24;
/** One thaw cycle with `melt: time`, seconds. */
const THAW_PERIOD = 80;

interface Flake {
  x: number;
  y: number;
  r: number;
  fall: number;
  phase: number;
  /** Near flakes land; far ones pass behind, smaller and fainter. */
  near: boolean;
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  r: number;
  /** Powder drifts on the wind; a drop is meltwater and falls. */
  drop: boolean;
}

/** The inks snow is drawn in. */
export interface SnowInks {
  /** The soft shadow that lifts a cap off the page, and how far it spreads. */
  readonly shadow: string;
  readonly shadowBlur: number;
  readonly shadowDrop: number;
  readonly body: string;
  /** The shade at a cap's foot, wide and soft, then narrow and deeper. */
  readonly foot: string;
  readonly footLine: string;
  /** The outline of a cap's upper edge, on a light page only. */
  readonly edge: string | undefined;
  readonly icicle: string;
  readonly icicleEdge: string;
  /** A drop of meltwater. */
  readonly drip: string;
  /** A flake, from its heart to its rim. */
  readonly flake: readonly (readonly [number, string])[];
}

/**
 * The inks of snow on a light or a dark page. With a `tint`, the page's own color for the snow:
 * the same lights and shades, mixed from that color instead of white and cool blue, so it still
 * reads as snow with depth and not as a flat fill.
 */
export const snowInks = (light: boolean, tint?: Rgba): SnowInks => {
  if (tint === undefined) {
    return {
      shadow: light ? "rgba(70, 95, 135, 0.45)" : "rgba(150, 190, 255, 0.3)",
      shadowBlur: light ? 3 : 2.5,
      shadowDrop: light ? 0.5 : 0,
      body: "#fdfeff",
      foot: light ? "rgba(150, 175, 215, 0.32)" : "rgba(120, 150, 205, 0.4)",
      footLine: light ? "rgba(120, 150, 200, 0.4)" : "rgba(95, 125, 185, 0.55)",
      edge: light ? "rgba(120, 145, 185, 0.45)" : undefined,
      icicle: light ? "rgba(214, 232, 250, 0.95)" : "rgba(220, 238, 255, 0.85)",
      icicleEdge: light ? "rgba(105, 140, 185, 0.6)" : "rgba(255, 255, 255, 0.5)",
      drip: light ? "rgba(120, 160, 210, 0.9)" : "rgba(200, 225, 255, 0.9)",
      flake: light
        ? [
            [0, "rgba(255,255,255,1)"],
            [0.4, "rgba(252,253,255,0.95)"],
            [0.55, "rgba(175,190,215,0.45)"],
            [1, "rgba(175,190,215,0)"],
          ]
        : [
            [0, "rgba(255,255,255,1)"],
            [0.5, "rgba(240,246,255,0.85)"],
            [1, "rgba(220,235,255,0)"],
          ],
    };
  }
  return {
    shadow: light ? ink(darker(tint, 0.5), 0.45) : ink(lighter(tint, 0.3), 0.3),
    shadowBlur: light ? 3 : 2.5,
    shadowDrop: light ? 0.5 : 0,
    body: ink(lighter(tint, 0.1)),
    foot: ink(darker(tint, 0.3), light ? 0.32 : 0.4),
    footLine: ink(darker(tint, 0.42), light ? 0.4 : 0.55),
    edge: light ? ink(darker(tint, 0.4), 0.45) : undefined,
    icicle: ink(lighter(tint, 0.35), light ? 0.95 : 0.85),
    icicleEdge: light ? ink(darker(tint, 0.35), 0.6) : ink(lighter(tint, 0.7), 0.5),
    drip: ink(light ? darker(tint, 0.15) : lighter(tint, 0.2), 0.9),
    flake: [
      [0, ink(lighter(tint, 0.55), 1)],
      [0.45, ink(lighter(tint, 0.1), 0.92)],
      [0.6, ink(darker(tint, light ? 0.25 : 0), 0.4)],
      [1, ink(tint, 0)],
    ],
  };
};

export class SnowWeather implements Weather<SnowSettings> {
  readonly flakes: Flake[] = [];
  readonly bits: Bit[] = [];
  /** Icicle lengths, each by its place on the box or the letter it hangs from. */
  icicles = new Map<number, number>();
  /** The icicles of the reading before: one that is seen again comes over with its length. */
  #before = new Map<number, number>();
  #ground: Ground | undefined;
  /** Rests whose ledge was settled at once (start settled, or reduced motion); it follows them. */
  #seen: Float32Array = new Float32Array(0);
  /** Ledges already settled. */
  #settled = new Uint8Array(0);
  #seat = -1;
  #settling = 0;
  #flip = false;
  /** The inks in use and the flake made from them, kept while the page and the color stay. */
  #inks: { key: string; inks: SnowInks; flake: HTMLCanvasElement } | undefined;
  readonly #near: number[] = [];
  readonly #xs: number[] = [];
  readonly #ys: number[] = [];
  readonly #bases: number[] = [];
  readonly #depths: number[] = [];

  get busy(): boolean {
    return this.flakes.length > 0 || this.bits.length > 0;
  }

  reread(ground: Ground): void {
    const before = this.#ground;
    this.#ground = ground;
    const { relief } = ground;
    if (ground.unmoved) return;
    // A ledge settled before stays settled wherever the page moved it: it is not filled again
    // after the pointer melted it.
    this.#seen =
      before === undefined || this.#seen.length !== before.relief.count
        ? new Float32Array(relief.count)
        : carry(before.relief, this.#seen, relief);
    this.#settled = new Uint8Array(relief.ledgeStart.length);
    for (let ledge = 0; ledge < this.#settled.length; ledge++) {
      let seen = 0;
      for (let rest = relief.ledgeStart[ledge]!; rest >= 0; rest = relief.rightOf[rest]!) {
        if (this.#seen[rest]! > 0) seen++;
      }
      if (seen * 2 > relief.lengthOf(ledge)) this.#settled[ledge] = 1;
    }
    // Icicles follow what they hang from; those not seen again by the next reading are let go.
    this.#before = this.icicles;
    this.icicles = new Map();
  }

  clear(ground: Ground | undefined): void {
    this.flakes.length = 0;
    this.bits.length = 0;
    this.icicles.clear();
    this.#before.clear();
    this.#seen.fill(0);
    this.#settled.fill(0);
    this.#seat = -1;
    ground?.snow.depth.fill(0);
  }

  /** The length of an icicle, or undefined for one not met before. */
  #icicle(key: number): number | undefined {
    return this.icicles.get(key) ?? this.#before.get(key);
  }

  /** The deepest snow lies now: at most the depth asked for, less in lighter snow. */
  #deepest(settings: SnowSettings): number {
    return settings.depth * clamp(0.5 + settings.amount * 0.5, 0, 1);
  }

  step(frame: Frame, settings: SnowSettings): void {
    const ground = frame.ground;
    if (ground !== this.#ground) this.reread(ground);
    const pack = ground.snow;
    const { relief } = ground;
    const { dt, ledges, random, calm, pointer } = frame;
    const amount = settings.amount * frame.strength;
    const deepest = this.#deepest(settings);
    // Snow going away (turned off, taken off the page, or no longer settling) thaws, and so
    // does snow that melts with time, now and then.
    const thawing =
      frame.leaving ||
      !settings.accumulate ||
      (settings.melt === "time" && Math.sin((frame.time / THAW_PERIOD) * Math.PI * 2) > 0.45);

    // A component that starts settled settles the whole page anew when it takes over.
    if (frame.seat !== this.#seat) {
      this.#seat = frame.seat;
      if (settings.settled) {
        this.#seen.fill(0);
        this.#settled.fill(0);
      }
    }

    // What lies: settled at once under reduced motion or when asked to start settled.
    if (settings.accumulate && !frame.leaving && (calm || settings.settled)) {
      for (const ledge of ledges) {
        if (this.#settled[ledge] === 1) continue;
        pack.settle(ledge, deepest);
        this.#settled[ledge] = 1;
        for (let rest = relief.ledgeStart[ledge]!; rest >= 0; rest = relief.rightOf[rest]!) {
          this.#seen[rest] = 1;
        }
      }
    }

    // Snow left over a lowered depth (lighter snow, the snow going away) melts down to it; snow
    // that no longer settles melts away entirely.
    for (const ledge of ledges) {
      const start = relief.ledgeStart[ledge]!;
      if (pack.depth[start]! <= 0 && pack.total(ledge) <= 0) continue;
      for (let rest = start; rest >= 0; rest = relief.rightOf[rest]!) {
        const cap = settings.accumulate ? pack.capOf(rest, deepest) : 0;
        if (pack.depth[rest]! > cap) {
          pack.depth[rest] = Math.max(cap, pack.depth[rest]! - (calm ? Infinity : 3 * dt));
        }
      }
    }

    if (!calm) {
      if (settings.accumulate && !thawing) {
        for (const ledge of ledges) pack.fall(ledge, SNOWFALL * amount * dt, deepest);
      }
      if (thawing) for (const ledge of ledges) pack.thaw(ledge, (frame.leaving ? 2 : 0.3) * dt);

      // Settling, at a steady rate whatever the frame rate.
      this.#settling += dt * SETTLE_HZ;
      while (this.#settling >= 1) {
        this.#settling -= 1;
        this.#flip = !this.#flip;
        for (const ledge of ledges) {
          pack.slump(ledge, deepest, 0.5, this.#flip, (x, y, lost, side) => {
            if (this.bits.length < 260 && chance(random, Math.min(1, lost * 1.5))) {
              this.bits.push({
                x,
                y,
                vx: side * between(random, 6, 22) + frame.wind * 0.3,
                vy: between(random, 0, 20),
                life: between(random, 0.8, 1.6),
                age: 0,
                r: between(random, 0.8, 1.8),
                drop: false,
              });
            }
          });
        }
      }
    }

    // The warm pointer melts a trail.
    if (settings.melt === "pointer" && pointer.present) {
      relief.ledgesIn(pointer.y - WARM_RADIUS, pointer.y + WARM_RADIUS, this.#near);
      const melted = pack.meltNear(this.#near, pointer.x, pointer.y, WARM_RADIUS, WARM_RATE * dt);
      if (
        !calm &&
        melted > 0.4 &&
        this.bits.length < 260 &&
        chance(random, Math.min(1, melted / 6))
      ) {
        this.bits.push({
          x: pointer.x + between(random, -10, 10),
          y: pointer.y + between(random, -4, 6),
          vx: 0,
          vy: 30,
          life: 1.5,
          age: 0,
          r: between(random, 1.2, 2),
          drop: true,
        });
      }
    }

    // Gusts lift snow off the tops.
    if (frame.gust > 0.02 && !calm) {
      const share = clamp(frame.gust * dt * 2.2, 0, 0.5);
      for (const ledge of ledges) {
        pack.blow(ledge, share, (rest, lost) => {
          if (this.bits.length < 320 && chance(random, Math.min(1, lost * 0.8))) {
            this.bits.push({
              x: relief.x(rest),
              y: relief.y(rest) - pack.depth[rest]! - 1,
              vx: frame.wind * between(random, 0.6, 1.1),
              vy: between(random, -40, -5),
              life: between(random, 0.8, 1.8),
              age: 0,
              r: between(random, 0.6, 1.6),
              drop: false,
            });
          }
        });
      }
    }

    this.#icicles(frame, settings, deepest, thawing);
    this.#fall(frame, settings, amount, deepest);
  }

  #icicles(frame: Frame, settings: SnowSettings, deepest: number, thawing: boolean) {
    if (!settings.icicles) {
      this.icicles.clear();
      return;
    }
    const { relief } = frame.ground;
    const { dt, calm, pointer, masks } = frame;
    const band = masks.band;
    const grow = calm ? Infinity : (0.25 + settings.amount) * frame.strength * 1.2 * dt;
    const pack = frame.ground.snow;
    for (const index of relief.undersidesIn(band.y, band.y + band.height, this.#near)) {
      // Icicles grow where snow lies above to feed them.
      const feeder = relief.undersides[index]!.feeder;
      const fed = feeder >= 0 && pack.depth[feeder]! >= 2;
      this.#eachIcicle(frame, index, deepest, (key, x, y, longest) => {
        // Where the snow starts settled, an icicle met for the first time hangs full grown.
        let length = this.#icicle(key) ?? (settings.settled && fed && !frame.leaving ? longest : 0);
        if (thawing) length = Math.max(0, length - dt * 0.8);
        else if (fed && frame.strength > 0.05) {
          length = Math.min(longest, length + grow * (longest / ICICLE_LONGEST));
        }
        // The pointer's warmth shortens it, drop by drop.
        if (settings.melt === "pointer" && pointer.present) {
          const near = Math.hypot(pointer.x - x, pointer.y - (y + length / 2));
          if (near < WARM_RADIUS && length > 0) {
            length = Math.max(0, length - WARM_RATE * 0.25 * dt * (1 - near / WARM_RADIUS));
            if (!calm && this.bits.length < 260 && chance(frame.random, dt * 4)) {
              this.bits.push({
                x,
                y: y + length,
                vx: 0,
                vy: 10,
                life: 1.4,
                age: 0,
                r: 1.4,
                drop: true,
              });
            }
          }
        }
        this.icicles.set(key, length);
      });
    }
  }

  /**
   * Calls back for every icicle of an underside: its key, root x and y, and longest length. Its
   * place, shape and key come from the box or letter it hangs from, so it keeps them when the
   * page moves that.
   */
  #eachIcicle(
    frame: Frame,
    index: number,
    deepest: number,
    visit: (key: number, x: number, y: number, longest: number) => void,
  ) {
    const { relief } = frame.ground;
    const under = relief.undersides[index]!;
    const cell = relief.cell;
    const left = relief.left + under.from * cell;
    const right = relief.left + (under.to + 1) * cell;
    const y = relief.top + (under.row + 1) * cell;
    const room = under.below * 0.45;
    if (room < 3) return;
    const anchor = under.anchor >= 0 ? relief.anchors[under.anchor] : undefined;
    const origin = anchor?.x ?? 0;
    const base =
      anchor === undefined ? Math.round(y) : mix2(anchorId(anchor), Math.round(y - anchor.y));
    const grid = relief.grid;
    const first = Math.ceil((left - origin) / ICICLE_SPACING - 0.4);
    for (let slot = first; ; slot++) {
      const at = origin + (slot + 0.4) * ICICLE_SPACING;
      if (at >= right - 2) break;
      const seed = hash2(base, slot);
      // Not every place grows one.
      if (seed < 0.3) continue;
      const x = clamp(at + (hash2(slot, base) - 0.5) * ICICLE_SPACING * 0.6, left + 2, right - 2);
      // The air right below this icicle: it never reaches down to what is under it.
      const column = grid.columnOf(x);
      const below = under.row + 1;
      let air = 0;
      while (air < (ICICLE_LONGEST * 3) / cell && !grid.solidCell(column, below + air)) air++;
      if (air * cell < ICICLE_ROOM) continue;
      const longest = Math.min(
        room,
        air * cell * 0.4,
        ICICLE_LONGEST * (0.25 + 0.75 * seed ** 2),
        deepest * 2.4,
      );
      if (longest < 2) continue;
      visit(mix2(base, slot), x, y, longest);
    }
  }

  #fall(frame: Frame, settings: SnowSettings, amount: number, deepest: number) {
    const { dt, view, random, calm, ground, time } = frame;
    const flakes = this.flakes;
    if (calm) {
      flakes.length = 0;
      this.bits.length = 0;
      return;
    }
    const most = Math.round((FLAKES_PER_1000 * view.width * amount) / 1000);
    const bottom = view.y + view.height + 20;
    // New flakes come in at the top (or anywhere, the first time, so a page never starts empty).
    const missing = most - flakes.length;
    const fresh = flakes.length === 0;
    for (let n = 0; n < Math.min(missing, fresh ? most : Math.ceil(most * dt * 0.25) + 1); n++) {
      const near = chance(random, 0.6);
      const r = near ? between(random, 1.2, 3.2) : between(random, 0.6, 1.6);
      const spread = Math.abs(frame.wind) * 2;
      flakes.push({
        x: view.x - (frame.wind > 0 ? spread : 0) + random() * (view.width + spread),
        y: fresh ? view.y + random() * view.height : view.y - between(random, 4, 60),
        r,
        fall: (near ? 34 : 20) + r * between(random, 9, 15),
        phase: random() * Math.PI * 2,
        near,
      });
    }
    for (let i = flakes.length - 1; i >= 0; i--) {
      const flake = flakes[i]!;
      const sway = Math.sin(time * 1.4 + flake.phase) * (8 + flake.r * 3);
      const before = flake.y;
      flake.x += (frame.wind * (flake.near ? 1 : 0.7) + sway) * dt;
      flake.y += flake.fall * dt;
      let gone = flake.y > bottom || flake.x < view.x - 200 || flake.x > view.x + view.width + 200;
      if (!gone && flake.near) {
        const rest = ground.landing(flake.x, before, flake.y);
        if (rest >= 0) {
          if (settings.accumulate) ground.snow.add(rest, flake.r * 0.22, deepest);
          gone = true;
        }
      }
      if (gone) {
        flakes[i] = flakes[flakes.length - 1]!;
        flakes.pop();
      }
    }
    // Too many after the snow got lighter: the extra ones go. Once the snow has faded out, so do the
    // last ones, which no longer show.
    if (flakes.length > most + 20) flakes.length = Math.max(0, most);
    if (frame.strength <= 0) flakes.length = 0;

    const bits = this.bits;
    for (let i = bits.length - 1; i >= 0; i--) {
      const bit = bits[i]!;
      bit.age += dt;
      if (bit.drop) {
        bit.vy += 900 * dt;
      } else {
        bit.vy += 60 * dt;
        bit.vx += (frame.wind - bit.vx) * dt;
      }
      const before = bit.y;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      const landed = bit.drop && ground.landing(bit.x, before, bit.y) >= 0;
      if (bit.age >= bit.life || landed || bit.y > bottom) {
        bits[i] = bits[bits.length - 1]!;
        bits.pop();
      }
    }
  }

  draw(pen: CanvasRenderingContext2D, frame: Frame, settings: SnowSettings): void {
    const { light } = frame.reading;
    const key = `${light}/${frame.tint?.join() ?? ""}`;
    if (this.#inks?.key !== key) {
      const inks = snowInks(light, frame.tint);
      this.#inks = { key, inks, flake: sprite(32, inks.flake) };
    }
    const { inks, flake } = this.#inks;
    // Snow going away fades as it melts, and fades back in when it is turned on again.
    pen.globalAlpha = frame.lying;
    this.#drawCaps(pen, frame, inks);
    if (settings.icicles) this.#drawIcicles(pen, frame, inks);
    pen.globalAlpha = 1;
    this.#drawFlakes(pen, frame, inks, flake);
  }

  #drawCaps(pen: CanvasRenderingContext2D, frame: Frame, inks: SnowInks) {
    const { ground, ledges, view } = frame;
    const { relief } = ground;
    const pack = ground.snow;
    const xs = this.#xs;
    const ys = this.#ys;
    const bases = this.#bases;
    const depths = this.#depths;
    const half = relief.cell / 2;
    const grid = relief.grid;
    /** Whether something solid stands beside a rest, as high as its snow: no overhang there. */
    const walled = (rest: number, side: -1 | 1): boolean => {
      const column = relief.column[rest]! + side;
      const row = relief.row[rest]!;
      const high = Math.ceil(pack.depth[rest]! / relief.cell);
      for (let up = 1; up <= high; up++) {
        if (grid.solidCell(column, row - up) || grid.solidCell(column + side, row - up))
          return true;
      }
      return false;
    };
    const top = view.y - 60;
    const bottom = view.y + view.height + 60;
    const body = new Path2D();
    const edge = new Path2D();
    const foot = new Path2D();
    let any = false;
    for (const ledge of ledges) {
      let rest = relief.ledgeStart[ledge]!;
      const y0 = relief.y(rest);
      if (y0 < top || y0 > bottom) continue;
      // Each stretch of the ledge with snow on it is one cap.
      while (rest >= 0) {
        while (rest >= 0 && pack.depth[rest]! < THIN) rest = relief.rightOf[rest]!;
        if (rest < 0) break;
        xs.length = 0;
        ys.length = 0;
        bases.length = 0;
        depths.length = 0;
        let first = rest;
        let last = rest;
        let deepest = 0;
        while (rest >= 0 && pack.depth[rest]! >= THIN) {
          deepest = Math.max(deepest, pack.depth[rest]!);
          // A little smoothing over three rests: snow is soft.
          const left = relief.leftOf[rest]!;
          const right = relief.rightOf[rest]!;
          const here = pack.topOf(rest);
          const a = left >= 0 && pack.depth[left]! >= THIN ? pack.topOf(left) : here;
          const b = right >= 0 && pack.depth[right]! >= THIN ? pack.topOf(right) : here;
          xs.push(relief.x(rest));
          ys.push((a + 2 * here + b) / 4);
          bases.push(relief.y(rest));
          depths.push(pack.depth[rest]!);
          last = rest;
          rest = relief.rightOf[rest]!;
        }
        if (deepest < SLIGHT) continue;
        // The cap ends where the snow thins out, not in a film trailing down a rounded corner.
        let from = 0;
        let to = xs.length - 1;
        while (from < to && depths[from]! < TAPER) {
          from++;
          first = relief.rightOf[first]!;
        }
        while (to > from && depths[to]! < TAPER) {
          to--;
          last = relief.leftOf[last]!;
        }
        if (to - from < 1) continue;
        any = true;
        // The ends overhang a little and round down onto the edge.
        const overStart = walled(first, -1) ? 0 : Math.min(3, depths[from]! * 0.55);
        const overEnd = walled(last, 1) ? 0 : Math.min(3, depths[to]! * 0.55);
        const x0 = xs[from]! - half - overStart;
        const x1 = xs[to]! + half + overEnd;
        const foot0 = bases[from]! + 0.6;
        const foot1 = bases[to]! + 0.6;
        for (const path of [body, edge]) {
          path.moveTo(x0, foot0);
          path.quadraticCurveTo(x0, ys[from]!, xs[from]!, ys[from]!);
          for (let i = from + 1; i < to; i++) {
            path.quadraticCurveTo(
              xs[i]!,
              ys[i]!,
              (xs[i]! + xs[i + 1]!) / 2,
              (ys[i]! + ys[i + 1]!) / 2,
            );
          }
          path.lineTo(xs[to]!, ys[to]!);
          path.quadraticCurveTo(x1, ys[to]!, x1, foot1);
        }
        foot.moveTo(x1, foot1);
        for (let i = to; i >= from; i--) {
          body.lineTo(xs[i]!, bases[i]! + 0.6);
          foot.lineTo(xs[i]!, bases[i]! + 0.6);
        }
        foot.lineTo(x0, foot0);
        body.closePath();
      }
    }
    if (!any) return;
    // A soft shadow lifts the snow off the page, so white snow reads on a white page too.
    pen.save();
    pen.shadowColor = inks.shadow;
    pen.shadowBlur = inks.shadowBlur;
    pen.shadowOffsetY = inks.shadowDrop;
    pen.fillStyle = inks.body;
    pen.fill(body);
    pen.restore();
    // Its foot lies in its own shade: a cool band where it meets what it rests on, which gives it
    // depth and keeps it apart from light letters on a dark page.
    pen.save();
    pen.clip(body);
    pen.lineJoin = "round";
    pen.lineWidth = 3.6;
    pen.strokeStyle = inks.foot;
    pen.stroke(foot);
    pen.lineWidth = 1.6;
    pen.strokeStyle = inks.footLine;
    pen.stroke(foot);
    pen.restore();
    if (inks.edge !== undefined) {
      // On a light page the snow's upper edge is outlined, never where it meets what it rests on.
      pen.lineWidth = 0.8;
      pen.strokeStyle = inks.edge;
      pen.stroke(edge);
    }
  }

  #drawIcicles(pen: CanvasRenderingContext2D, frame: Frame, inks: SnowInks) {
    const { relief } = frame.ground;
    const { view } = frame;
    pen.beginPath();
    let any = false;
    const highlights: number[] = [];
    for (const index of relief.undersidesIn(view.y - 40, view.y + view.height + 40, this.#near)) {
      this.#eachIcicle(frame, index, Infinity, (key, x, y) => {
        const length = this.#icicle(key) ?? 0;
        if (length < 1.2) return;
        const width = 1.6 + length * 0.16;
        const bend = (hash2(key, 7) - 0.5) * length * 0.12;
        pen.moveTo(x - width / 2, y - 0.5);
        pen.quadraticCurveTo(x - width * 0.3, y + length * 0.55, x + bend, y + length);
        pen.quadraticCurveTo(x + width * 0.35, y + length * 0.5, x + width / 2, y - 0.5);
        pen.closePath();
        highlights.push(x - width * 0.12, y + 1, x + bend * 0.7, y + length * 0.75);
        any = true;
      });
    }
    if (!any) return;
    pen.fillStyle = inks.icicle;
    pen.fill();
    pen.lineWidth = 0.7;
    pen.strokeStyle = inks.icicleEdge;
    pen.stroke();
    pen.beginPath();
    for (let i = 0; i < highlights.length; i += 4) {
      pen.moveTo(highlights[i]!, highlights[i + 1]!);
      pen.lineTo(highlights[i + 2]!, highlights[i + 3]!);
    }
    pen.lineWidth = 0.8;
    pen.strokeStyle = "rgba(255, 255, 255, 0.9)";
    pen.stroke();
  }

  #drawFlakes(
    pen: CanvasRenderingContext2D,
    frame: Frame,
    inks: SnowInks,
    image: HTMLCanvasElement,
  ) {
    const fade = smoothstep(0, 0.3, frame.strength);
    for (const flake of this.flakes) {
      const size = flake.r * 2.6;
      pen.globalAlpha = (flake.near ? 0.95 : 0.5) * fade;
      pen.drawImage(image, flake.x - size / 2, flake.y - size / 2, size, size);
    }
    for (const bit of this.bits) {
      const left = 1 - bit.age / bit.life;
      if (bit.drop) {
        pen.globalAlpha = 0.8 * left;
        pen.fillStyle = inks.drip;
        pen.beginPath();
        pen.ellipse(bit.x, bit.y, bit.r * 0.8, bit.r * 1.2, 0, 0, Math.PI * 2);
        pen.fill();
      } else {
        const size = bit.r * 2.4;
        pen.globalAlpha = 0.9 * left;
        pen.drawImage(image, bit.x - size / 2, bit.y - size / 2, size, size);
      }
    }
    pen.globalAlpha = 1;
  }
}
