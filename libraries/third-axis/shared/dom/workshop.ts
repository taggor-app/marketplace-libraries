/**
 * The workshop: the page's one keeper of every object. One per page (a module singleton: the
 * shared folder is one module), it holds the single WebGL renderer and runs one animation loop.
 *
 * - Only objects near the screen are read, moved and drawn.
 * - An object is drawn again only when its pose, its content or its colors change. A scroll alone
 *   draws nothing: each drawing scrolls with its object like any other element of the page.
 * - The loop runs only while something moves or waits to be drawn, and stops otherwise; a hidden
 *   tab gets no frames at all.
 * - A frame reads every object first and writes after, and draws them all before copying any.
 * - An object away from the screen for a while gives its canvas's memory back, and a page left
 *   without objects gives the renderer back.
 * - Without WebGL (or after the GPU took the context away) objects keep a body made of CSS.
 */
import { TaRenderer, type TaDrawing } from "../gl/renderer";
import type { TaObject, TaScreen } from "./object";

/** Milliseconds an object stays away from the screen before its canvas is emptied. */
const RELEASE_AFTER = 5000;

/** Milliseconds a page stays without objects before its renderer is given back. */
const RETIRE_AFTER = 5000;

/** How far around the screen objects are kept drawn, so they are ready before they scroll in. */
const NEARBY = "320px";

/** The canvas pixels one frame draws, in millions, and the objects it draws whatever they cost. */
const PIXELS_PER_FRAME = 16;
const LEAST_PER_FRAME = 4;

/** The most canvas pixels per CSS px: past this the eye gains nothing and the GPU pays. */
const MOST_DENSITY = 2;

/**
 * The canvas pixels per CSS px a body in motion is drawn at, from the finest to the coarsest. A
 * frame's drawing starts at the first; a device that cannot keep up moves down the list.
 */
const MOVING_DENSITIES = [1.5, 1.25, 1, 0.8] as const;

/** Milliseconds between two frames past which the later one came late (a frame was dropped). */
const LATE_FRAME = 22;

/** Late frames in a row before bodies in motion are drawn coarser, and frames on time before finer. */
const LATE_BEFORE_COARSER = 3;
const ON_TIME_BEFORE_FINER = 120;

/** How far around an object the pointer still tilts it, px: its body and shadow reach about that far. */
const POINTER_REACH = 16;

/** The bodies drawn in one frame past which the page counts as busy. */
const BUSY_FROM = 4;

/** Milliseconds a body stays at rest before it is drawn again at the screen's full sharpness. */
const SETTLE_AFTER = 260;

/**
 * Milliseconds after something that may recolor content (a hover, a press, a theme switch) at
 * which its colors are read again: soon, and once more when colors that ease in have settled.
 */
const RECOLOR_AT = [70, 420] as const;

/**
 * Milliseconds an object's content may stay unseen while its first drawing is made. The styles
 * hold the same time by themselves, so the content shows even if nothing here ever runs.
 */
export const TA_HOLD_FOR = 600;

/** The element a node is drawn inside: its slot, its parent, or its shadow root's host. */
const drawnAround = (node: Element): Element | null => {
  const root = node.getRootNode();
  const host = typeof ShadowRoot === "function" && root instanceof ShadowRoot ? root.host : null;
  return node.assignedSlot ?? node.parentElement ?? host;
};

/** What the workshop holds for each object besides the object itself. */
interface Bench {
  hold: ReturnType<typeof setTimeout> | undefined;
  readonly listeners: AbortController;
  readonly mutations: MutationObserver | undefined;
  readonly watched: Set<Node>;
  timers: ReturnType<typeof setTimeout>[];
  awaySince: number | undefined;
}

/** The page's workshop. */
export class TaWorkshop {
  readonly objects = new Set<TaObject>();
  /** The visitor asks for less motion. */
  calm = false;
  /** The visitor's system paints its own colors: objects stay plain content. */
  forced = false;
  readonly #benches = new Map<TaObject, Bench>();
  readonly #byElement = new WeakMap<Element, TaObject>();
  #renderer: TaRenderer | null | undefined;
  #frame = 0;
  #last = 0;
  #scrolled = false;
  /** Which of the densities bodies in motion are drawn at, and the frames that decide it. */
  #coarseness = 0;
  #drew = false;
  #late = 0;
  #onTime = 0;
  /** When each object last moved, ms. */
  readonly #movedAt = new WeakMap<TaObject, number>();
  #listening: AbortController | undefined;
  #near: IntersectionObserver | undefined;
  #sizes: ResizeObserver | undefined;
  #themes: MutationObserver | undefined;
  #density: MediaQueryList | undefined;
  #sweep: ReturnType<typeof setTimeout> | undefined;
  #retire: ReturnType<typeof setTimeout> | undefined;
  #recolors: ReturnType<typeof setTimeout>[] = [];

  /** The page's renderer: made on first use; `null` without WebGL. */
  get renderer(): TaRenderer | null {
    if (this.#renderer === undefined) {
      const made = TaRenderer.make();
      this.#renderer = made;
      made?.canvas.addEventListener("webglcontextlost", (event) => {
        // Only the renderer in use: one given back loses its context on purpose.
        if (this.#renderer !== made) return;
        event.preventDefault();
        this.#renderer = null;
        this.#forgetAll();
        made.canvas.addEventListener(
          "webglcontextrestored",
          () => {
            if (this.#renderer !== null) return;
            made.dispose();
            this.#renderer = undefined;
            this.#forgetAll();
          },
          { once: true },
        );
      });
    }
    return this.#renderer;
  }

  #forgetAll(): void {
    for (const object of this.objects) object.forget();
    this.wake();
  }

  /** Puts an object in the workshop. */
  join(object: TaObject): void {
    this.#start();
    this.objects.add(object);
    const { host, slot, scene, object: posed } = object.elements;
    this.#byElement.set(host, object);
    this.#byElement.set(posed, object);
    const listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true } as const;
    const reread = (): void => {
      object.stale = true;
      this.wake();
    };
    const mutations =
      typeof MutationObserver === "function" ? new MutationObserver(reread) : undefined;
    const bench: Bench = {
      // The wait for a first drawing never lasts: past it the object is ready as it is.
      hold: setTimeout(() => {
        object.announce("none");
      }, TA_HOLD_FOR),
      listeners,
      mutations,
      watched: new Set(),
      timers: [],
      awaySince: undefined,
    };
    this.#benches.set(object, bench);
    this.#watch(object, host);

    object.parent = this.#parentOf(host);
    const point = (event: PointerEvent): void => {
      // Nested, it moves with the object it stands on, which hears the same pointer.
      if (object.parent !== undefined) return;
      if (object.config.motion !== "tilt" || this.calm) return;
      // A press whose end was never heard (the button let go over another window, a drag the
      // browser took over) ends here: no button is down any more.
      if (object.pressed && event.type === "pointermove" && event.buttons === 0) let_go();
      // While it is pressed it holds the tilt it had: something in it is being dragged (a knob,
      // a thumb, a selection), and an object turning under the pointer would fight the drag.
      if (object.pressed) return;
      const shape = object.survey?.shape;
      if (shape === undefined) return;
      const rect = scene.getBoundingClientRect();
      const scale = scene.offsetWidth > 0 && rect.width > 0 ? rect.width / scene.offsetWidth : 1;
      const x = (event.clientX - rect.left) / scale - shape.x;
      const y = (event.clientY - rect.top) / scale - shape.y;
      // Only over the object itself: the tag may be wider than what it wraps (a line of text,
      // a small button in a full row), and the empty part of it moves nothing.
      const over =
        x >= -POINTER_REACH &&
        y >= -POINTER_REACH &&
        x <= shape.width + POINTER_REACH &&
        y <= shape.height + POINTER_REACH;
      object.pointer = over
        ? {
            nx: (x / Math.max(1, shape.width)) * 2 - 1,
            ny: (y / Math.max(1, shape.height)) * 2 - 1,
          }
        : undefined;
      if (!over) object.pressed = false;
      this.wake();
    };
    const recolor = (): void => {
      for (const timer of bench.timers) clearTimeout(timer);
      bench.timers = RECOLOR_AT.map((wait) =>
        setTimeout(() => {
          object.tinted = true;
          this.wake();
        }, wait),
      );
    };
    const let_go = (): void => {
      if (!object.pressed) return;
      object.pressed = false;
      recolor();
      this.wake();
    };
    host.addEventListener("pointerenter", recolor, options);
    host.addEventListener("pointermove", point, options);
    host.addEventListener(
      "pointerdown",
      (event) => {
        point(event);
        // Nested, it hears no pointer of its own (it has no pose to lean), yet a press on it
        // is a press.
        object.pressed =
          object.parent !== undefined ||
          object.pointer !== undefined ||
          object.config.motion !== "tilt";
        recolor();
        this.wake();
      },
      options,
    );
    host.addEventListener("pointerup", let_go, options);
    const leave = (event: PointerEvent): void => {
      // A drag that leaves the object goes on: the tilt is let go when the button is, wherever
      // that happens (the page hears it for every object: see `#letGoAll`).
      if (event.type === "pointerleave" && object.pressed && event.buttons !== 0) return;
      object.pointer = undefined;
      let_go();
      this.wake();
    };
    host.addEventListener("pointerleave", leave, options);
    host.addEventListener("pointercancel", leave, options);
    host.addEventListener("lostpointercapture", let_go, options);
    host.addEventListener("focusin", recolor, options);
    host.addEventListener("focusout", recolor, options);
    // A picture that finishes loading changes the content's colors, and often its size.
    host.addEventListener("load", reread, { signal: listeners.signal, capture: true });
    slot.addEventListener("slotchange", reread, options);

    this.#near?.observe(host);
    this.#sizes?.observe(host);
    this.#sizes?.observe(posed);
    // Where nothing reports what is near the screen, every object is.
    if (this.#near === undefined) object.near = true;
    this.wake();
  }

  /**
   * Ends every press. A press ends for sure when the button is let go, and that may happen
   * anywhere: outside the object, outside the window, in another tab. So the page itself listens
   * for every way a press can end, and no object is ever left believing it is still held.
   */
  readonly #letGoAll = (): void => {
    let held = false;
    for (const object of this.objects) {
      held ||= object.pressed;
      object.pressed = false;
    }
    if (held) this.wake();
  };

  /** The object an element is part of the content of: the nearest one around it, if any. */
  #parentOf(host: Element): TaObject | undefined {
    for (let node = drawnAround(host), level = 0; node !== null && level < 64; level++) {
      if (node.tagName === host.tagName) return this.#byElement.get(node);
      node = drawnAround(node);
    }
    return undefined;
  }

  /** Watches the content for changes, through the open shadow roots it was read through. */
  #watch(object: TaObject, ...nodes: Node[]): void {
    const bench = this.#benches.get(object);
    if (bench?.mutations === undefined) return;
    for (const node of nodes) {
      if (bench.watched.has(node)) continue;
      bench.watched.add(node);
      bench.mutations.observe(node, { subtree: true, childList: true, attributes: true });
    }
  }

  /** Takes an object out of the workshop. */
  leave(object: TaObject): void {
    const bench = this.#benches.get(object);
    if (bench !== undefined) {
      bench.listeners.abort();
      bench.mutations?.disconnect();
      for (const timer of bench.timers) clearTimeout(timer);
      clearTimeout(bench.hold);
      this.#benches.delete(object);
    }
    this.objects.delete(object);
    this.#near?.unobserve(object.elements.host);
    this.#sizes?.unobserve(object.elements.host);
    this.#sizes?.unobserve(object.elements.object);
    object.dispose();
    if (this.objects.size === 0) this.#stop();
  }

  /** An object changed what it is asked to be: it is drawn anew. */
  changed(object: TaObject): void {
    object.reset();
    this.wake();
  }

  /** Asks for a frame. */
  wake(): void {
    if (this.#frame !== 0 || typeof requestAnimationFrame !== "function") return;
    this.#frame = requestAnimationFrame((now) => {
      this.#tick(now);
    });
  }

  /** Draws one frame now, without waiting for the browser (for tests). */
  flush(now = performance.now()): void {
    if (this.#frame !== 0) cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#tick(now);
  }

  #start(): void {
    clearTimeout(this.#retire);
    this.#retire = undefined;
    if (this.#listening !== undefined) return;
    const listening = new AbortController();
    this.#listening = listening;
    const options = { signal: listening.signal, passive: true } as const;
    if (typeof IntersectionObserver === "function") {
      this.#near = new IntersectionObserver(
        (entries) => {
          const now = performance.now();
          for (const entry of entries) {
            const object = this.#byElement.get(entry.target);
            const bench = object === undefined ? undefined : this.#benches.get(object);
            if (object === undefined || bench === undefined) continue;
            object.near = entry.isIntersecting;
            bench.awaySince = object.near ? undefined : now;
            if (object.near) object.moved = true;
            // Away from the screen there is nothing to wait for: it is drawn before it shows.
            else object.announce("none");
          }
          this.#sweepLater();
          this.wake();
        },
        { rootMargin: NEARBY },
      );
    }
    if (typeof ResizeObserver === "function") {
      this.#sizes = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const object = this.#byElement.get(entry.target);
          if (object === undefined) {
            // The page itself: what clips each object may have moved.
            for (const each of this.objects) each.moved = true;
          } else {
            object.stale = true;
          }
        }
        this.wake();
      });
      this.#sizes.observe(document.documentElement);
    }
    if (typeof MutationObserver === "function") {
      // A theme is switched on the root or the body, by a class, an attribute or a style.
      this.#themes = new MutationObserver(this.#recolorAll);
      this.#themes.observe(document.documentElement, { attributes: true });
      if (document.body !== null) this.#themes.observe(document.body, { attributes: true });
    }
    addEventListener(
      "scroll",
      () => {
        this.#scrolled = true;
        for (const object of this.objects) {
          if (object.near && object.scrolls) {
            this.wake();
            return;
          }
        }
      },
      { ...options, capture: true },
    );
    addEventListener(
      "resize",
      () => {
        for (const object of this.objects) object.moved = true;
        this.wake();
      },
      options,
    );
    // Every way a press can end without the pressed object hearing of it.
    addEventListener("pointerup", this.#letGoAll, { ...options, capture: true });
    addEventListener("pointercancel", this.#letGoAll, { ...options, capture: true });
    addEventListener("blur", this.#letGoAll, options);
    addEventListener("pagehide", this.#letGoAll, options);
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState === "hidden") {
          for (const object of this.objects) object.pointer = undefined;
          this.#letGoAll();
        }
      },
      options,
    );
    const media = (query: string): MediaQueryList | undefined =>
      typeof matchMedia === "function" ? matchMedia(query) : undefined;
    const motion = media("(prefers-reduced-motion: reduce)");
    this.calm = motion?.matches ?? false;
    motion?.addEventListener?.(
      "change",
      () => {
        this.calm = motion.matches;
        for (const object of this.objects) {
          object.pointer = undefined;
          object.snap();
        }
        this.wake();
      },
      options,
    );
    const forced = media("(forced-colors: active)");
    this.forced = forced?.matches ?? false;
    forced?.addEventListener?.(
      "change",
      () => {
        this.forced = forced.matches;
        this.#redrawAll();
      },
      options,
    );
    media("(prefers-color-scheme: dark)")?.addEventListener?.("change", this.#recolorAll, options);
    this.#watchDensity();
  }

  #stop(): void {
    this.#listening?.abort();
    this.#listening = undefined;
    this.#near?.disconnect();
    this.#near = undefined;
    this.#sizes?.disconnect();
    this.#sizes = undefined;
    this.#themes?.disconnect();
    this.#themes = undefined;
    this.#density?.removeEventListener?.("change", this.#onDensity);
    this.#density = undefined;
    if (this.#frame !== 0 && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(this.#frame);
    }
    this.#frame = 0;
    this.#last = 0;
    clearTimeout(this.#sweep);
    this.#sweep = undefined;
    for (const timer of this.#recolors) clearTimeout(timer);
    this.#recolors = [];
    // The renderer waits a little: a page that swaps its content brings objects right back.
    this.#retire = setTimeout(() => {
      this.#retire = undefined;
      if (this.objects.size > 0) return;
      const retired = this.#renderer;
      this.#renderer = undefined;
      retired?.dispose();
    }, RETIRE_AFTER);
  }

  #redrawAll(): void {
    for (const object of this.objects) object.dirty = true;
    this.wake();
  }

  // A page may write to its root on every frame: the colors are read a few times, not each time.
  readonly #recolorAll = (): void => {
    if (this.#recolors.length > 0) return;
    this.#recolors = [40, 400, 1100].map((wait, index, all) =>
      setTimeout(() => {
        if (index === all.length - 1) this.#recolors = [];
        for (const object of this.objects) object.tinted = true;
        this.wake();
      }, wait),
    );
  };

  // The screen's pixel ratio changed (a zoom, another monitor): the canvases are drawn anew.
  readonly #onDensity = (): void => {
    this.#watchDensity();
    this.#redrawAll();
  };

  #watchDensity(): void {
    this.#density?.removeEventListener?.("change", this.#onDensity);
    this.#density =
      typeof matchMedia === "function" && typeof devicePixelRatio === "number"
        ? matchMedia(`(resolution: ${String(devicePixelRatio)}dppx)`)
        : undefined;
    this.#density?.addEventListener?.("change", this.#onDensity);
  }

  /** Empties the canvases of objects gone from the screen for a while, when their time comes. */
  #sweepLater(): void {
    if (this.#sweep !== undefined) return;
    let waiting = false;
    for (const bench of this.#benches.values()) waiting ||= bench.awaySince !== undefined;
    if (!waiting) return;
    this.#sweep = setTimeout(() => {
      this.#sweep = undefined;
      const now = performance.now();
      for (const [object, bench] of this.#benches) {
        if (bench.awaySince === undefined || now - bench.awaySince < RELEASE_AFTER) continue;
        bench.awaySince = undefined;
        if (!object.near) object.release();
      }
      this.#sweepLater();
    }, RELEASE_AFTER / 2);
  }

  #tick(now: number): void {
    this.#frame = 0;
    const dt = this.#last === 0 ? 1 / 60 : Math.min(0.1, Math.max(0, (now - this.#last) / 1000));
    // The frame before drew and this one came late: the GPU has more than it can do. Bodies in
    // motion are drawn coarser until frames come on time again, then little by little finer.
    if (this.#drew && this.#last !== 0) {
      if (now - this.#last > LATE_FRAME) {
        this.#onTime = 0;
        if (++this.#late >= LATE_BEFORE_COARSER && this.#coarseness < MOVING_DENSITIES.length - 1) {
          this.#coarseness++;
          this.#late = 0;
        }
      } else {
        this.#late = 0;
        if (++this.#onTime >= ON_TIME_BEFORE_FINER && this.#coarseness > 0) {
          this.#coarseness--;
          this.#onTime = 0;
        }
      }
    }
    this.#drew = false;
    this.#last = now;
    const scrolled = this.#scrolled;
    this.#scrolled = false;
    // With the system's own colors on, the styles show the content plain: nothing is drawn.
    if (this.forced) {
      for (const object of this.objects) object.announce("none");
      this.#last = 0;
      return;
    }
    const live: TaObject[] = [];
    for (const object of this.objects) if (object.near) live.push(object);
    let again = false;

    // Reads first, then writes: the content, then where each object is.
    for (const object of live) {
      if (!object.stale && !object.tinted) continue;
      if (object.read(now)) {
        this.#watch(object, ...object.roots);
        object.parent = this.#parentOf(object.elements.host);
      } else again = true;
    }
    const root = document.documentElement.getBoundingClientRect();
    const screen = {
      width: document.documentElement.clientWidth || innerWidth,
      height: document.documentElement.clientHeight || innerHeight,
      root: { left: root.left, right: root.right, bottom: root.bottom },
      density: Math.min(MOST_DENSITY, Math.max(1, devicePixelRatio || 1)),
      moving: MOVING_DENSITIES[this.#coarseness] ?? 1,
      now,
      busy: false as boolean,
    } satisfies TaScreen;
    for (const object of live) {
      if (object.moved || object.config.motion === "scroll" || (scrolled && object.scrolls)) {
        object.measure(screen);
      }
    }

    const due: TaObject[] = [];
    for (const object of live) {
      const moving = object.step(now / 1000, dt, this.calm);
      const restless = !this.calm && object.restless;
      if (moving || restless || object.root?.moving === true) this.#movedAt.set(object, now);
      // A body counts as in motion until it has rested a moment: one that stops and starts, as
      // under a scroll, keeps its coarser drawing instead of being drawn sharp in between.
      object.moving = now - (this.#movedAt.get(object) ?? -Infinity) < SETTLE_AFTER;
      object.elements.object.toggleAttribute("data-moving", object.moving);
      if (!object.moving && (object.coarse || object.unlit)) object.dirty = true;
      if (object.dirty) due.push(object);
      again ||= object.moving;
    }
    if (due.length > 0) {
      // A frame draws what fits its budget; on a page crowded with objects the rest wait a frame.
      let room = PIXELS_PER_FRAME;
      let taken = 0;
      for (const object of due) {
        if (taken >= LEAST_PER_FRAME && object.load > room) break;
        taken++;
        room -= object.load;
      }
      if (taken < due.length) again = true;
      const renderer = this.renderer;
      const jobs: TaDrawing[] = [];
      const drawn: TaObject[] = [];
      screen.busy = taken > BUSY_FROM;
      for (const object of due.slice(0, taken)) {
        object.dirty = false;
        const job = object.write(renderer, screen);
        if (job !== undefined) {
          jobs.push(job);
          drawn.push(object);
        } else if (object.lost) {
          object.announce("none");
        } else if (object.lettered) {
          // Solid letters are the whole drawing: there is no body to wait for.
          object.announce("body");
        } else if (object.flat) {
          object.announce("fallback");
        }
      }
      renderer?.draw(jobs);
      for (const object of drawn) object.announce("body");
      this.#drew = jobs.length > 0;
    }
    // A drawing may have left something to read again (an object whose inner object moved).
    for (const object of live) again ||= object.stale;
    if (again) this.wake();
    else this.#last = 0;
  }
}

let current: TaWorkshop | undefined;

/** The page's workshop, made on first use. */
export const taWorkshop = (): TaWorkshop => {
  current ??= new TaWorkshop();
  return current;
};
