/**
 * Storm: the sky darkens over the page's background and, now and then, lightning backlights the
 * page: the air flashes in two or three quick pulses (never more than three a second) while
 * everything solid stays dark against it, and a bolt forks down through the largest stretch of
 * open sky, never across text.
 *
 * Under reduced motion there is no lightning at all: only the storm's dusk.
 */
import { clamp } from "../core/numbers";
import { between, type Random } from "../core/random";
import type { StormSettings } from "./settings";
import type { Frame, Weather } from "../stage/frame";

/** The storm's dusk over the background, at full strength. */
const DUSK_LIGHT = 0.12;
const DUSK_DARK = 0.22;
/** The brightest flash. */
const FLASH = 0.55;
/** How far a bolt keeps from anything solid, px. */
const BOLT_CLEARANCE = 56;
/** How fast a pulse fades, per second. */
const PULSE_DECAY = 14;

interface Flash {
  age: number;
  /** When each pulse comes, seconds after the first. */
  readonly pulses: readonly number[];
  readonly bolt: readonly number[] | undefined;
  readonly forks: readonly (readonly number[])[];
}

/** A jagged line from a point down to a depth: x and y pairs. */
export const boltPath = (random: Random, x: number, top: number, bottom: number): number[] => {
  const points = [x, top];
  let px = x;
  let py = top;
  while (py < bottom) {
    py += between(random, 14, 38);
    px += between(random, -22, 22);
    points.push(px, Math.min(py, bottom));
  }
  return points;
};

/** Brightness of a flash at an age: each pulse lights up at once and fades fast. */
export const flashLevel = (pulses: readonly number[], age: number): number => {
  let level = 0;
  for (const at of pulses) {
    if (age >= at) level = Math.max(level, Math.exp(-(age - at) * PULSE_DECAY));
  }
  return level;
};

export class StormWeather implements Weather<StormSettings> {
  flash: Flash | undefined;
  #wait = 3;

  get busy(): boolean {
    return this.flash !== undefined;
  }

  clear(): void {
    this.flash = undefined;
    this.#wait = 3;
  }

  step(frame: Frame, settings: StormSettings): void {
    const { dt, calm, random, view, masks } = frame;
    if (calm) {
      this.flash = undefined;
      return;
    }
    if (this.flash !== undefined) {
      this.flash.age += dt;
      if (this.flash.age > (this.flash.pulses[this.flash.pulses.length - 1] ?? 0) + 0.5) {
        this.flash = undefined;
      }
      return;
    }
    if (frame.strength < 0.2) return;
    this.#wait -= dt;
    if (this.#wait > 0) return;
    const minute = 60 / Math.max(0.1, settings.frequency * frame.strength);
    this.#wait = minute * between(random, 0.4, 1.6);
    // Two or three pulses, at least a third of a second apart.
    const pulses = [0, between(random, 0.34, 0.5)];
    if (random() < 0.5) pulses.push(pulses[1]! + between(random, 0.34, 0.6));
    let bolt: number[] | undefined;
    const forks: number[][] = [];
    if (settings.bolts) {
      // The open sky: of a few places across the view, the farthest from anything solid.
      let best = -1;
      let bestX = view.x + view.width / 2;
      for (let n = 0; n < 14; n++) {
        const x = view.x + view.width * (0.06 + 0.88 * random());
        let open = 0;
        for (const share of [0.15, 0.3, 0.45])
          open += masks.opennessAt(x, view.y + view.height * share);
        if (open > best) {
          best = open;
          bestX = x;
        }
      }
      // It strikes down the open sky only as far as the sky stays open.
      let bottom = view.y + view.height * between(random, 0.45, 0.8);
      for (let y = view.y; y < bottom; y += 16) {
        if (masks.opennessAt(bestX, y) < BOLT_CLEARANCE) {
          bottom = y - 24;
          break;
        }
      }
      if (best > 3 * 60 && bottom > view.y + view.height * 0.2) {
        bolt = boltPath(random, bestX, view.y - 10, bottom);
        for (let n = 0; n < 2; n++) {
          const from = 2 * Math.floor(between(random, 2, bolt.length / 2 - 1));
          forks.push(
            boltPath(
              random,
              bolt[from]!,
              bolt[from + 1]!,
              bolt[from + 1]! + between(random, 50, 140),
            ),
          );
        }
      }
    }
    this.flash = { age: 0, pulses, bolt, forks };
  }

  draw(_pen: CanvasRenderingContext2D, frame: Frame): void {
    const { view, reading } = frame;
    const strength = clamp(frame.strength, 0, 1.5);
    const dusk = (reading.light ? DUSK_LIGHT : DUSK_DARK) * strength;
    const flash = this.flash;
    const level = flash === undefined ? 0 : flashLevel(flash.pulses, flash.age);
    frame.overAir((air) => {
      air.fillStyle = "rgb(18, 24, 44)";
      air.globalAlpha = dusk * (1 - level);
      air.fillRect(view.x, view.y, view.width, view.height);
      air.globalAlpha = 1;
      if (flash === undefined || level < 0.01) return;
      air.fillStyle = `rgba(232, 238, 255, ${(FLASH * level * clamp(strength, 0, 1)).toFixed(3)})`;
      air.fillRect(view.x, view.y, view.width, view.height);
      if (flash.bolt === undefined) return;
      air.lineCap = "round";
      air.lineJoin = "round";
      for (const [width, alpha] of [
        [9, 0.18],
        [4, 0.35],
        [1.6, 1],
      ] as const) {
        air.strokeStyle = `rgba(245, 248, 255, ${(alpha * level).toFixed(3)})`;
        air.lineWidth = width;
        for (const path of [flash.bolt, ...flash.forks]) {
          air.beginPath();
          air.moveTo(path[0]!, path[1]!);
          for (let k = 2; k < path.length; k += 2) air.lineTo(path[k]!, path[k + 1]!);
          air.stroke();
        }
      }
    });
  }
}
