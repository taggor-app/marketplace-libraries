/**
 * The theater: where the scene meets the browser, once per page. Every cat on the page joins the
 * same theater, so however many there are, the page gets one animation loop, one canvas, one
 * reading of the page and one set of controls.
 *
 * - the canvas covers the screen in the top layer and never takes the pointer (see `layer`); it
 *   is laid on the page, not on the screen, so it scrolls with the page: between two frames of a
 *   fast scroll the cats stay on what they stand on;
 * - the controls follow the pointer and touch, with a handle and a hint over what the mouse rests
 *   on (see `controls`); the painter draws (`painter`);
 * - the loop runs only while someone is on stage, and pauses with the tab;
 * - a component can send its cat off instead of taking it away at once: it stays a member until
 *   the cat has left, and the theater closes behind the last one as behind any other;
 * - the canvas, the handle and the hint live in the shadow root of a component that is shown; when that one
 *   leaves or hides, they move to another.
 */
import type { Cat, CatOptions } from "../cat/cat";
import type { Dye } from "../cat/coats";
import { seeded, type Random } from "../core/random";
import type { Rect } from "../core/shapes";
import type { Toy, ToyKind } from "../toys/toy";
import { pageSource } from "../world/page";
import type { World, WorldSource } from "../world/world";
import { Controls, type Company } from "./controls";
import { layer, LAYER, lift, lifted, shown } from "./layer";
import { paint } from "./painter";
import { Scene } from "./scene";

/** Frames between checks that the layers still live somewhere shown, in the top layer. */
const HOME_EVERY = 60;
/** Frames between looks at the visitor's clock. */
const CLOCK_EVERY = 3600;
/** Late at night (from 10 pm to 6 am): cats sleep more. */
export const lateAt = (date: Date): boolean => date.getHours() >= 22 || date.getHours() < 6;

export const viewNow = (): Rect => ({
  x: scrollX,
  y: scrollY,
  width: innerWidth,
  height: innerHeight,
});

/** The most of the screen's height a header may take before it no longer counts as one. */
const MOST_HEADER = 0.4;

/**
 * The part of the view the cats live in: below the opaque layers stuck across the top of the
 * screen (a sticky header, a banner), which are the top of the screen to them. They climb no
 * higher and come back in below it. `covers` are in screen pixels.
 */
export const stageOf = (view: Rect, covers: readonly Rect[]): Rect => {
  let top = 0;
  for (const cover of covers) {
    const atTop = cover.y <= 1 && cover.x <= view.width * 0.25 && cover.width >= view.width * 0.5;
    if (atTop) top = Math.max(top, cover.y + cover.height);
  }
  top = Math.min(top, view.height * MOST_HEADER);
  return { x: view.x, y: view.y + top, width: view.width, height: view.height - top };
};

/** One component's part of the theater: what it put on stage, and its way out. */
export interface Cast {
  readonly id: string;
  addCat(options: Omit<CatOptions, "cast">): Cat;
  addToy(kind: ToyKind, x: number, y: number): Toy;
  /** Whether a cat or toy of this key is still on stage. */
  has(key: string): boolean;
  /** Changes the label or touchability without taking anything off stage. */
  update(member: Partial<Omit<Member, "root">>): void;
  /** Gives its cats their coats in the page's colors (with none, their coats as they were). */
  dye(colors: Dye): void;
  /**
   * Sends what it put on stage off the page, gracefully (see the scene's `dismiss`), and leaves
   * once that is gone; `gone` is called then.
   */
  retire(gone?: () => void): void;
  /**
   * Stays after all. True when a cat it had sent off was still on its way and stays too; false
   * when the stage is empty of it, to be filled again.
   */
  recall(): boolean;
  /** Takes everything it put on stage away at once. */
  leave(): void;
}

export interface Member {
  readonly root: ShadowRoot | HTMLElement;
  /** A tooltip for the handle over this member's cats and toys. */
  readonly label?: string;
  /** The pointer may not pick up what this member puts on stage. */
  readonly untouchable?: boolean;
  /** Called after the page was read again: what it took from the page (its colors) may be new. */
  readonly refresh?: () => void;
}

export class Theater implements Company {
  readonly scene: Scene;
  readonly canvas: HTMLCanvasElement;
  readonly #controls: Controls;
  readonly #source: WorldSource;
  readonly #members = new Map<string, Member>();
  /** The members that sent their cats off, and what to call when those are gone. */
  readonly #retiring = new Map<string, (() => void) | undefined>();
  /** The elements the components sit in: the page reader leaves them out. */
  readonly #hosts = new WeakSet<Element>();
  readonly #pen: CanvasRenderingContext2D | null;
  #next = 1;
  #frame = 0;
  #last = 0;
  #running = false;
  #stops: (() => void)[] = [];
  /** The world the scene last stepped in: a new one (the page changed) settles every body. */
  #world: World | undefined;
  /** Canvas pixels per screen pixel, and the size and place the canvas was given. */
  #ratio = 1;
  #size = "";
  #place = "";
  /** Where on the page the canvas's top left corner is: what is drawn is drawn from there. */
  #origin = { x: 0, y: 0 };
  /** The page pixel just past the canvas's bottom and right, as it was last laid. */
  #reach = { x: 0, y: 0 };
  /** The clock idle animations follow; it stands still under reduced motion. */
  #shownTime = 0;
  /** Draws the ground read from the page faintly, for setting a page up. */
  showGround = false;

  constructor(options: { readonly source?: WorldSource; readonly random?: Random } = {}) {
    this.#source = options.source ?? pageSource({ skip: (element) => this.#hosts.has(element) });
    this.scene = new Scene(options.random ?? seeded(Math.floor(Math.random() * 2 ** 31)));
    this.canvas = layer("canvas", "wc-stage", {
      width: "100vw",
      height: "100vh",
      pointerEvents: "none",
      zIndex: String(LAYER),
    });
    this.#pen = this.canvas.getContext("2d");
    const handle = layer("div", "wc-handle", {
      display: "none",
      touchAction: "none",
      cursor: "grab",
      zIndex: String(LAYER + 1),
    });
    // The hint over a cat the mouse rests on: a small dark pill, readable on any page.
    const hint = layer("div", "wc-hint", {
      pointerEvents: "none",
      zIndex: String(LAYER + 2),
      opacity: "0",
      transition: "opacity 160ms ease",
      padding: "5px 10px 6px",
      borderRadius: "999px",
      background: "rgba(22, 22, 31, 0.92)",
      color: "#ffffff",
      font: "500 12px/1.2 system-ui, -apple-system, 'Segoe UI', sans-serif",
      letterSpacing: "0.01em",
      whiteSpace: "nowrap",
      // A light rim under the dark pill, like every figure on the stage: it reads on any page.
      boxShadow: "0 0 0 1.5px rgba(255, 255, 255, 0.9), 0 6px 16px rgba(0, 0, 0, 0.28)",
    });
    this.#controls = new Controls(this.scene, this, handle, hint);
  }

  // ——— The company ———

  touchable(cast: string): boolean {
    return this.#members.get(cast)?.untouchable !== true;
  }

  label(cast: string): string {
    return this.#members.get(cast)?.label ?? "";
  }

  // ——— Members ———

  /** A component comes on stage. */
  join(member: Member): Cast {
    const id = `cast-${this.#next++}`;
    this.#members.set(id, member);
    if (member.root instanceof ShadowRoot) this.#hosts.add(member.root.host);
    else this.#hosts.add(member.root);
    this.#home();
    this.#start();
    const scene = this.scene;
    return {
      id,
      addCat: (options) => scene.addCat({ ...options, cast: id }),
      addToy: (kind, x, y) => scene.addToy(kind, x, y, { cast: id }),
      has: (key) => scene.has(key),
      update: (change) => {
        const known = this.#members.get(id);
        if (known !== undefined) this.#members.set(id, { ...known, ...change });
      },
      dye: (colors) => scene.dye(id, colors),
      retire: (gone) => {
        if (!this.#members.has(id)) return;
        scene.dismiss(id);
        this.#retiring.set(id, gone);
      },
      recall: () => {
        this.#retiring.delete(id);
        return this.#members.has(id) && scene.recall(id);
      },
      leave: () => this.#leave(id),
    };
  }

  /** A member is gone, with everything it put on stage. The last one closes the theater. */
  #leave(id: string) {
    if (!this.#members.has(id)) return;
    this.scene.removeCast(id);
    this.#members.delete(id);
    this.#retiring.delete(id);
    if (this.#members.size === 0) this.#stop();
    else this.#home();
  }

  /** Members whose cats were sent off leave once nothing of theirs is on stage. */
  #usher() {
    for (const [id, gone] of this.#retiring) {
      if (this.scene.staged(id)) continue;
      this.#leave(id);
      gone?.();
    }
  }

  /**
   * The layers live with a member that is shown (a layer is still hidden inside a hidden element,
   * such as a closed tab), and in the top layer: moving them, or their host being moved, takes them
   * out of it, so they are lifted again.
   */
  #home() {
    let home: Member | undefined;
    for (const member of this.#members.values()) {
      home ??= member;
      if (shown(member.root)) {
        home = member;
        break;
      }
    }
    const { handle, hint } = this.#controls;
    if (home !== undefined && this.canvas.parentNode !== home.root) {
      home.root.append(this.canvas, handle);
      if (hint !== undefined) home.root.append(hint);
    }
    lift(this.canvas);
    lift(handle);
    if (hint !== undefined) lift(hint);
  }

  // ——— The loop ———

  #start() {
    if (this.#running) return;
    this.#running = true;
    this.#lay(viewNow());

    // The source reads the page again after a change; the next frame sees a new world and settles.
    const stopWatching = this.#source.watch?.(() => undefined);
    if (stopWatching !== undefined) this.#stops.push(stopWatching);

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const calm = () => {
      this.scene.calm = motion.matches;
    };
    calm();
    this.#on(motion, "change", calm);

    this.#controls.attach();
    this.#stops.push(() => this.#controls.detach());

    this.#world = undefined;
    this.#last = performance.now();
    let frames = 0;
    const frame = (now: number) => {
      frames++;
      const homeless =
        !shown(this.canvas.parentNode) ||
        (typeof this.canvas.showPopover === "function" && !lifted(this.canvas));
      if (frames % HOME_EVERY === 0 && homeless) this.#home();
      if (frames % CLOCK_EVERY === 1) this.scene.night = lateAt(new Date());
      this.step((now - this.#last) / 1000);
      this.#last = now;
      // The last member may have left in that step, and the loop with it.
      if (this.#running) this.#frame = requestAnimationFrame(frame);
    };
    this.#frame = requestAnimationFrame(frame);
  }

  /**
   * Lays the canvas over what the visitor sees, each frame, writing only what changed (phones
   * resize often).
   *
   * In the top layer it is laid on the page, at the place the view is scrolled to: the browser
   * then scrolls it with the page, in step with the content even when a frame is late. It is kept
   * a pixel inside the page's own extent, so it never makes the page longer than it is; when the
   * page turns out shorter than where the canvas lay (content collapsed under it), it goes back
   * to the top for a frame and lets the page settle. Outside the top layer (older browsers) it is
   * fixed to the screen.
   */
  #lay(view: Rect) {
    const { canvas } = this;
    const ratio = devicePixelRatio || 1;
    const onPage = lifted(canvas);
    let width = view.width;
    let height = view.height;
    let x = 0;
    let y = 0;
    if (onPage) {
      const page = document.documentElement;
      const wide = page.scrollWidth;
      const tall = page.scrollHeight;
      width = Math.max(1, Math.min(view.width, wide - 1));
      height = Math.max(1, Math.min(view.height, tall - 1));
      if (wide >= this.#reach.x && tall >= this.#reach.y) {
        x = Math.max(0, Math.min(view.x, wide - width - 1));
        y = Math.max(0, Math.min(view.y, tall - height - 1));
      }
    }
    const size = `${width}x${height}@${ratio}`;
    if (size !== this.#size) {
      this.#size = size;
      this.#ratio = ratio;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    const place = `${onPage ? "absolute" : "fixed"} ${x} ${y}`;
    if (place !== this.#place) {
      this.#place = place;
      canvas.style.position = onPage ? "absolute" : "fixed";
      canvas.style.left = `${x}px`;
      canvas.style.top = `${y}px`;
    }
    this.#origin = onPage ? { x, y } : { x: view.x, y: view.y };
    this.#reach = onPage ? { x: x + width + 1, y: y + height + 1 } : { x: 0, y: 0 };
  }

  #stop() {
    if (!this.#running) return;
    this.#running = false;
    cancelAnimationFrame(this.#frame);
    for (const stop of this.#stops.splice(0)) stop();
    this.#size = "";
    this.#place = "";
    this.#reach = { x: 0, y: 0 };
    this.canvas.remove();
    this.#controls.handle.remove();
    this.#controls.hint?.remove();
  }

  #on(target: EventTarget, type: string, listener: (event: Event) => void) {
    target.addEventListener(type, listener);
    this.#stops.push(() => target.removeEventListener(type, listener));
  }

  /** One frame: the scene runs, the handle follows, everything is drawn. */
  step(dt: number): void {
    const view = viewNow();
    const world = this.#source.world(view);
    if (world !== this.#world) {
      this.#world = world;
      this.scene.settle(world);
      for (const member of this.#members.values()) member.refresh?.();
    }
    this.scene.advance(
      dt,
      world,
      stageOf(view, this.#source.covers?.() ?? []),
      this.#controls.pointer(),
    );
    if (this.#retiring.size > 0) {
      this.#usher();
      if (!this.#running) return;
    }
    this.#controls.place(view);
    if (!this.scene.calm) this.#shownTime = this.scene.time;
    this.#lay(view);
    this.draw(view);
  }

  draw(view: Rect): void {
    if (this.#pen === null) return;
    paint(this.#pen, this.canvas.width, this.canvas.height, this.scene, {
      view,
      origin: this.#origin,
      ratio: this.#ratio,
      time: this.#shownTime,
      ground: this.showGround ? this.#source.grid?.() : undefined,
      covers: this.#source.covers?.(),
    });
  }
}

let shared: Theater | undefined;

/** The page's theater, made the first time a component asks for it. */
export const theater = (): Theater => {
  shared ??= new Theater();
  return shared;
};
