/**
 * The station: where the weather meets the browser, once per page. Every Micro Weather component
 * on the page joins the same station, so however many there are, the page gets one animation
 * loop, one canvas, one reading of the page and one pointer handler, and the phenomena share what
 * lies on the page (rain lands on the snow).
 *
 * - the canvas never takes the pointer. In the top layer it lies on the page, a little larger than
 *   the screen, and the browser scrolls it with the page: what lies on a letter stays on it at any
 *   scroll speed. It is moved back under the view as the view nears its edge (see `layer`);
 * - the page is read once, and again after it changes (see `source`); only the view and a margin
 *   around it are simulated and drawn;
 * - the loop runs while something moves and stops while the tab is hidden; under reduced motion
 *   it draws only when something changed (a scroll, the pointer, the page), and nothing falls or
 *   drifts;
 * - a phenomenon taken off the page fades out and leaves nothing behind;
 * - the canvas lives in the shadow root of a component that is shown; when that one leaves or
 *   hides, it moves to another.
 */
import { parseColor, type Rgba } from "../core/color";
import { clamp, smoothstep } from "../core/numbers";
import { seeded } from "../core/random";
import type { Rect } from "../core/shapes";
import { pageSource, type PageSource } from "../page/source";
import type { Reading } from "../page/reader";
import {
  DEFAULT_AIR,
  DEFAULT_STORM,
  Seats,
  type AirSettings,
  type Phenomenon,
  type RainSettings,
  type Seat,
  type SnowSettings,
  type StormSettings,
} from "../weather/settings";
import { RainWeather } from "../weather/rain";
import { SnowWeather } from "../weather/snow";
import { StormWeather } from "../weather/storm";
import type { Frame, PointerState, Weather } from "./frame";
import { Ground } from "./ground";
import { layer, LAYER, lift, lifted, shown } from "./layer";
import { Masks } from "./masks";

/** The settings of each phenomenon. */
export interface PhenomenonSettings {
  snow: SnowSettings;
  rain: RainSettings;
}

/** What is drawn: each phenomenon, and the storm that the rain may bring. */
type Drawn = Phenomenon | "storm";

/** The settings each drawn thing follows. */
interface DrawnSettings extends PhenomenonSettings {
  storm: StormSettings;
}

/** Frames between checks that the canvas still lives somewhere shown, in the top layer. */
const HOME_EVERY = 60;
/** Seconds a phenomenon takes to come in or go out. */
const FADE_SECONDS = 4;
/** Scroll speeds that make a gust: from a breeze to a full gale, px per second. */
const GUST_FROM = 1400;
const GUST_FULL = 5000;
/** The steady wind at full strength, and a gust's, px per second. */
const WIND_PX = 140;
const GUST_PX = 520;
/** Page pixels the canvas reaches past the view, above and below, when it lies on the page. */
export const CANVAS_PAD = 120;
/** How far the view may wander on the canvas before the canvas is moved back under it, px. */
const CANVAS_SLACK = 32;
/** The sharpest the canvas is drawn, in canvas pixels per page pixel, and the most pixels it has. */
const SHARPEST = 2;
const MOST_PIXELS = 6_000_000;

export const viewNow = (): Rect => ({
  x: scrollX,
  y: scrollY,
  width: innerWidth,
  height: innerHeight,
});

/** The phenomena, each with its own simulation. */
interface Systems {
  readonly snow: SnowWeather;
  readonly rain: RainWeather;
  readonly storm: StormWeather;
}

/**
 * The order phenomena are drawn in, back to front: a storm's dusk and lightning are the backdrop,
 * so the rain shows against them and the snow stays white.
 */
const DRAW_ORDER: readonly Drawn[] = ["storm", "rain", "snow"];

export class Station {
  readonly canvas: HTMLCanvasElement;
  readonly seats: { readonly [K in Phenomenon]: Seats<PhenomenonSettings[K]> };
  readonly systems: Systems;
  readonly masks = new Masks();
  /** How far each phenomenon has come in, 0 to 1. */
  readonly presence: Record<Drawn, number> = { snow: 0, rain: 0, storm: 0 };
  /** Reduced motion, as the visitor asks for it. */
  calm = false;
  readonly #pen: CanvasRenderingContext2D | null;
  #scratch: HTMLCanvasElement | undefined;
  readonly #source: PageSource;
  readonly #members = new Set<ShadowRoot>();
  /** The elements the components sit in: the page reader leaves them out. */
  readonly #hosts = new WeakSet<Element>();
  readonly #random = seeded(Math.floor(Math.random() * 2 ** 31));
  #reading: Reading | undefined;
  #ground: Ground | undefined;
  #running = false;
  #frame = 0;
  #frames = 0;
  #last = 0;
  #time = 0;
  #stops: (() => void)[] = [];
  /** Where the canvas is: the page point of its top left corner, its size and its sharpness. */
  #place = { x: 0, y: 0, width: 0, height: 0, ratio: 1, onPage: false };
  /** The settings each drawn thing last had: it fades out with them when taken off the page. */
  #lastSettings: Partial<DrawnSettings> = {};
  #pointer = { clientX: 0, clientY: 0, present: false, speed: 0, at: 0 };
  #trail: { x: number; y: number; start: boolean }[] = [];
  #scrollY = 0;
  #scrollSpeed = 0;
  readonly #gustSide: Record<Phenomenon, number> = { snow: 1, rain: 1 };
  #wanted = false;
  readonly #covers: DOMRect[] = [];
  /** Phenomena that have run since they were last cleared: something of them may lie on the page. */
  readonly #lying: Record<Drawn, boolean> = { snow: false, rain: false, storm: false };
  /** Phenomena coming back after being turned off. */
  readonly #returning: Record<Drawn, boolean> = { snow: false, rain: false, storm: false };
  /** The colors the page gave, as the browser reads them; read again with the page. */
  readonly #tints = new Map<string, Rgba | undefined>();

  constructor(options: { readonly source?: PageSource } = {}) {
    const wake = () => this.wake();
    this.seats = { snow: new Seats(wake), rain: new Seats(wake) };
    this.systems = { snow: new SnowWeather(), rain: new RainWeather(), storm: new StormWeather() };
    this.canvas = layer("canvas", "mw-weather", {
      width: "100vw",
      height: "100vh",
      pointerEvents: "none",
      zIndex: String(LAYER),
    });
    this.#source =
      options.source ??
      pageSource({
        skip: (element) => this.#hosts.has(element),
        // The canvas lies on the page: it is taken out while the page's own size is measured.
        around: () => {
          const display = this.canvas.style.display;
          this.canvas.style.display = "none";
          return () => {
            this.canvas.style.display = display;
          };
        },
      });
    this.#pen = this.canvas.getContext("2d");
  }

  /** The last reading of the page. */
  get reading(): Reading | undefined {
    return this.#reading;
  }

  /** What lies on the page, once it has been read. */
  get ground(): Ground | undefined {
    return this.#ground;
  }

  /** The page point at the canvas's top left corner, and its canvas pixels per page pixel. */
  get origin(): { readonly x: number; readonly y: number; readonly ratio: number } {
    return this.#place;
  }

  /** Whether the loop has a frame coming. */
  get awake(): boolean {
    return this.#frame !== 0;
  }

  // ——— Members ———

  /** A component comes on stage: the canvas may live in its shadow root. Returns its way out. */
  join(root: ShadowRoot): () => void {
    this.#members.add(root);
    this.#hosts.add(root.host);
    this.#home();
    this.#start();
    return () => {
      this.#members.delete(root);
      if (this.#members.size === 0) this.#stop();
      else this.#home();
    };
  }

  /** A phenomenon takes its seat: the last one of each kind in the page's order sets it. */
  place<K extends Phenomenon>(
    kind: K,
    settings: PhenomenonSettings[K],
    place?: Node,
  ): Seat<PhenomenonSettings[K]> {
    return (this.seats[kind] as Seats<PhenomenonSettings[K]>).seat(settings, place);
  }

  /** The canvas lives with a member that is shown, and in the top layer. */
  #home() {
    let home: ShadowRoot | undefined;
    for (const member of this.#members) {
      home ??= member;
      if (shown(member)) {
        home = member;
        break;
      }
    }
    if (home !== undefined && this.canvas.parentNode !== home) home.append(this.canvas);
    lift(this.canvas);
  }

  // ——— The loop ———

  /** Asks for a frame: the loop runs on, or draws once more under reduced motion. */
  wake(): void {
    this.#wanted = true;
    // A hidden tab draws nothing: the loop picks up when the visitor comes back.
    if (this.#running && this.#frame === 0 && !document.hidden) {
      this.#last = performance.now();
      this.#frame = requestAnimationFrame((now) => this.#tick(now));
    }
  }

  #start() {
    if (this.#running) return;
    this.#running = true;
    this.#on(window, "resize", () => this.wake());
    this.#on(document, "visibilitychange", () => this.wake());
    this.#stops.push(
      this.#source.watch(() => {
        this.#reread();
        this.wake();
      }),
    );
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const calm = () => {
      this.calm = motion.matches;
      this.wake();
    };
    this.calm = motion.matches;
    this.#on(motion, "change", calm);
    this.#on(window, "scroll", () => this.wake(), { passive: true });
    this.#on(
      window,
      "pointermove",
      (event) => {
        const move = event as PointerEvent;
        const pointer = this.#pointer;
        const now = performance.now();
        const gap = Math.max(1, now - pointer.at);
        const start = !pointer.present;
        pointer.speed =
          Math.hypot(move.clientX - pointer.clientX, move.clientY - pointer.clientY) / (gap / 1000);
        pointer.clientX = move.clientX;
        pointer.clientY = move.clientY;
        pointer.present = true;
        pointer.at = now;
        this.#trail.push({ x: move.clientX + scrollX, y: move.clientY + scrollY, start });
        if (this.#trail.length > 64) this.#trail.splice(0, this.#trail.length - 64);
        this.wake();
      },
      { passive: true },
    );
    const gone = () => {
      this.#pointer.present = false;
      this.wake();
    };
    this.#on(window, "blur", gone);
    this.#on(document.documentElement, "pointerleave", gone);
    this.#scrollY = scrollY;
    this.wake();
  }

  /**
   * Puts the canvas under the view. In the top layer it lies on the page and scrolls with it: it
   * is moved only when the view nears its edge, and never reaches past the page's own end. As a
   * fixed layer it covers the screen. Its bitmap is sized again only when its size changed.
   */
  #lay(view: Rect, pageBottom: number) {
    const place = this.#place;
    const onPage = lifted(this.canvas);
    const width = Math.max(1, document.documentElement.clientWidth || view.width);
    // On the page it never reaches past the page's own end as last read: it would hold the page
    // open after its content got shorter.
    const height = Math.max(
      1,
      Math.floor(onPage ? Math.min(view.height + 2 * CANVAS_PAD, pageBottom) : view.height),
    );
    const ratio = Math.min(
      devicePixelRatio || 1,
      SHARPEST,
      Math.sqrt(MOST_PIXELS / (width * height)),
    );
    const style = this.canvas.style;
    if (
      width !== place.width ||
      height !== place.height ||
      ratio !== place.ratio ||
      onPage !== place.onPage
    ) {
      place.width = width;
      place.height = height;
      place.ratio = ratio;
      place.onPage = onPage;
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
      style.position = onPage ? "absolute" : "fixed";
      style.width = `${width}px`;
      style.height = `${height}px`;
      if (!onPage) {
        style.left = "0";
        style.top = "0";
      }
      // Its place on the page is worked out again below.
      place.y = NaN;
    }
    if (!onPage) {
      place.x = view.x;
      place.y = view.y;
      return;
    }
    const x = Math.round(view.x);
    const y = clamp(
      Math.round(view.y) - CANVAS_PAD,
      0,
      Math.max(0, Math.floor(pageBottom - height)),
    );
    const covered =
      place.y <= view.y &&
      place.y + height >= Math.min(view.y + view.height, pageBottom) &&
      place.y + height <= pageBottom;
    if (x === place.x && covered && Math.abs(y - place.y) <= CANVAS_SLACK) return;
    place.x = x;
    place.y = y;
    style.left = `${x}px`;
    style.top = `${y}px`;
  }

  #stop() {
    if (!this.#running) return;
    this.#running = false;
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    for (const stop of this.#stops.splice(0)) stop();
    this.canvas.remove();
    // Nothing is left behind: the next component to come starts on a page read afresh.
    for (const kind of DRAW_ORDER) {
      this.systems[kind].clear(this.#ground);
      this.presence[kind] = 0;
    }
    this.#lastSettings = {};
    this.#returning.snow = this.#returning.rain = this.#returning.storm = false;
    this.#lying.snow = this.#lying.rain = this.#lying.storm = false;
    this.#tints.clear();
    this.#reading = undefined;
    this.#ground = undefined;
    this.#scratch = undefined;
    this.#source.forget();
    this.#place = { x: 0, y: 0, width: 0, height: 0, ratio: 1, onPage: false };
    this.canvas.width = 1;
    this.canvas.height = 1;
    this.#trail.length = 0;
    this.#scrollSpeed = 0;
  }

  #on(
    target: EventTarget,
    type: string,
    listener: (event: Event) => void,
    options?: AddEventListenerOptions,
  ) {
    target.addEventListener(type, listener, options);
    this.#stops.push(() => target.removeEventListener(type, listener, options));
  }

  #tick(now: number) {
    this.#frame = 0;
    if (!this.#running || document.hidden) return;
    this.#frames++;
    if (this.#frames % HOME_EVERY === 0) {
      const homeless =
        !shown(this.canvas.parentNode) ||
        (typeof this.canvas.showPopover === "function" && !lifted(this.canvas));
      if (homeless) this.#home();
    }
    const dt = (now - this.#last) / 1000;
    this.#last = now;
    this.#wanted = false;
    const moving = this.step(dt);
    if (moving || this.#wanted) {
      this.#frame = requestAnimationFrame((next) => this.#tick(next));
    }
  }

  /** The page was read again: what lies on it follows to the new rests. */
  #reread() {
    const reading = this.#source.reading(viewNow());
    if (reading === this.#reading) return;
    this.#take(reading);
  }

  /**
   * A color as the page wrote it (any CSS color, a `var()` too), read by the browser where the
   * canvas lives. Undefined for none, or for one the browser does not take.
   */
  #tintOf(color: string | undefined): Rgba | undefined {
    if (color === undefined || color === "") return undefined;
    if (this.#tints.has(color)) return this.#tints.get(color);
    const style = this.canvas.style;
    style.color = "";
    style.color = color;
    const tint = style.color === "" ? undefined : parseColor(getComputedStyle(this.canvas).color);
    style.color = "";
    this.#tints.set(color, tint);
    return tint;
  }

  #take(reading: Reading) {
    this.#reading = reading;
    // A color may follow the page's theme: it is read again with the page.
    this.#tints.clear();
    this.#ground = new Ground(reading.relief, this.#ground);

    for (const kind of DRAW_ORDER) (this.systems[kind] as Weather<unknown>).reread?.(this.#ground);
  }

  /**
   * A phenomenon's own wind, px per second, and its gust, 0 to 1: its steady wind, and a gust
   * while the page scrolls fast, blowing the way of its wind or the way the last gust blew.
   */
  #windOf(kind: Phenomenon, air: AirSettings): { wind: number; gust: number } {
    const gust = air.gusts && !this.calm ? smoothstep(GUST_FROM, GUST_FULL, this.#scrollSpeed) : 0;
    if (gust === 0 && air.wind !== 0) this.#gustSide[kind] = air.wind < 0 ? -1 : 1;
    return { wind: air.wind * WIND_PX + gust * this.#gustSide[kind] * GUST_PX, gust };
  }

  /** The settings a drawn thing follows now: a storm comes with rain that asks for one. */
  #settingsOf<K extends Drawn>(kind: K): DrawnSettings[K] | undefined {
    if (kind === "storm") {
      const storm = this.seats.rain.current?.storm === true ? DEFAULT_STORM : undefined;
      return storm as DrawnSettings[K] | undefined;
    }
    return this.seats[kind as Phenomenon].current as DrawnSettings[K] | undefined;
  }

  /** The scratch layer, as large and as sharp as the canvas. */
  #scratchPen(): CanvasRenderingContext2D | null {
    this.#scratch ??= document.createElement("canvas");
    const scratch = this.#scratch;
    if (scratch.width !== this.canvas.width) scratch.width = this.canvas.width;
    if (scratch.height !== this.canvas.height) scratch.height = this.canvas.height;
    return scratch.getContext("2d");
  }

  /**
   * One frame: phenomena fade in and out, step and draw. Returns whether anything still moves
   * (the loop goes on), which under reduced motion is only what fades or regrows.
   */
  step(seconds: number): boolean {
    const dt = clamp(seconds, 0, 0.05);
    const view = viewNow();
    const reading = this.#source.reading(view);
    if (reading !== this.#reading) this.#take(reading);
    const ground = this.#ground;
    if (ground === undefined) return false;
    this.#time += dt;

    // How fast the page scrolls: what each phenomenon's gusts come from.
    const scrolled = scrollY - this.#scrollY;
    this.#scrollY = scrollY;
    const speed = dt > 0 ? Math.abs(scrolled) / dt : 0;
    this.#scrollSpeed += (speed - this.#scrollSpeed) * clamp(dt * 6, 0, 1);

    const grid = reading.grid;
    this.masks.follow(grid, view);
    const band = this.masks.band;
    const ledges = ground.relief.ledgesIn(band.y, band.y + band.height);
    const pointer = this.#pointer;
    if (performance.now() - pointer.at > 120) pointer.speed = 0;
    const pointerState: PointerState = {
      x: pointer.clientX + scrollX,
      y: pointer.clientY + scrollY,
      speed: pointer.speed,
      present: pointer.present,
      trail: this.#trail.splice(0),
    };

    // Where the layers stuck to the screen are, asked before the canvas is moved: the page's
    // layout is still clean, so asking costs nothing.
    const covers = this.#covers;
    covers.length = 0;
    for (const cover of reading.covers) {
      const box = cover.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) covers.push(box);
    }
    this.#lay(view, reading.height);
    const place = this.#place;
    const pen = this.#pen;
    const ratio = place.ratio;
    const toPage = (context: CanvasRenderingContext2D) =>
      context.setTransform(ratio, 0, 0, ratio, -place.x * ratio, -place.y * ratio);
    if (pen !== null) {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
      pen.save();
      toPage(pen);
      // What scrolls under a sticky header is hidden: nothing is drawn over the header. The page
      // may scroll on before the next frame: the header is kept clear as far as it will get.
      if (covers.length > 0) {
        pen.beginPath();
        pen.rect(place.x, place.y, place.width, place.height);
        const ahead = place.onPage ? clamp(scrolled * 2, -240, 240) : 0;
        for (const box of covers) {
          pen.rect(
            box.left + view.x,
            box.top + view.y + Math.min(0, ahead),
            box.width,
            box.height + Math.abs(ahead),
          );
        }
        pen.clip("evenodd");
      }
    }

    const overAir = (draw: (scratch: CanvasRenderingContext2D) => void, alpha = 1) => {
      if (pen === null) return;
      const scratch = this.#scratchPen();
      if (scratch === null) return;
      scratch.setTransform(1, 0, 0, 1, 0, 0);
      scratch.globalCompositeOperation = "source-over";
      scratch.globalAlpha = 1;
      scratch.clearRect(0, 0, scratch.canvas.width, scratch.canvas.height);
      toPage(scratch);
      draw(scratch);
      toPage(scratch);
      scratch.globalAlpha = 1;
      scratch.filter = "none";
      scratch.globalCompositeOperation = "destination-in";
      scratch.drawImage(this.masks.air, band.x, band.y, band.width, band.height);
      scratch.globalCompositeOperation = "source-over";
      pen.save();
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.globalAlpha = alpha;
      pen.drawImage(scratch.canvas, 0, 0);
      pen.restore();
    };

    let moving = false;
    const fade = this.calm ? 1 : dt / FADE_SECONDS;
    for (const kind of DRAW_ORDER) {
      const seated = this.#settingsOf(kind);
      if (seated !== undefined) (this.#lastSettings as Record<Drawn, unknown>)[kind] = seated;
      // Taken off the page, it goes out with the settings it had.
      const settings = seated ?? this.#lastSettings[kind];
      // A storm comes and goes with its rain.
      const phenomenon: Phenomenon = kind === "storm" ? "rain" : kind;
      const target =
        seated !== undefined && this.seats[phenomenon].current?.enabled === true ? 1 : 0;
      const before = this.presence[kind];
      this.presence[kind] =
        target > before ? Math.min(target, before + fade) : Math.max(target, before - fade);
      const presence = this.presence[kind];
      const system = this.systems[kind] as Weather<unknown>;
      if (presence !== target) moving = true;
      // Turned off and on again, it fades back in; new to the page, it is there at once.
      if (seated === undefined || presence === 1) this.#returning[kind] = false;
      else if (target === 0) this.#returning[kind] = true;
      if (settings === undefined) continue;
      if (presence === 0 && target === 0 && !system.busy) {
        // Gone: nothing of it stays on the page.
        if (this.#lying[kind]) system.clear(ground);
        this.#lying[kind] = false;
        if (seated === undefined) delete this.#lastSettings[kind];
        continue;
      }
      this.#lying[kind] = true;
      // Each phenomenon has its own wind; taken off the page, it keeps the one it had.
      const air = (this.seats[phenomenon].current ?? this.#lastSettings[phenomenon]) as
        AirSettings | undefined;
      const { wind, gust } = this.#windOf(phenomenon, air ?? DEFAULT_AIR);
      const frame: Frame = {
        dt,
        time: this.#time,
        view,
        reading,
        ground,
        masks: this.masks,
        ledges,
        calm: this.calm,
        pointer: pointerState,
        wind,
        gust,
        // A storm brings harder rain.
        strength: presence * (kind === "rain" ? 1 + 0.5 * this.presence.storm : 1),
        presence,
        leaving: target === 0,
        lying: target === 0 || this.#returning[kind] ? smoothstep(0, 0.6, presence) : 1,
        tint: this.#tintOf(air?.color),
        seat: this.seats[phenomenon].seated,
        random: this.#random,
        overAir,
      };
      system.step(frame, settings);
      if (pen !== null) system.draw(pen, frame, settings);
      if (!this.calm && presence > 0) moving = true;
      if (system.busy) moving = true;
    }

    pen?.restore();
    return moving;
  }
}

let shared: Station | undefined;

/** The page's station, made the first time a component asks for it. */
export const station = (): Station => {
  shared ??= new Station();
  return shared;
};
