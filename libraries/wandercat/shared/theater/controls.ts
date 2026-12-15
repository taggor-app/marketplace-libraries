/**
 * The visitor's controls: the pointer and touch.
 *
 * - A press of the mouse on a cat or a toy picks it up at once (a quick click on a cat pets it);
 *   a small handle (a hand cursor) shows over what the mouse rests on, after a short dwell, and a
 *   moment later a hint over it says what can be done. The pointer moving over a cat strokes it,
 *   and wiggling near one is prey (the scene sees the pointer and how fast it moves).
 * - On touch screens a finger that lands on a cat or a toy picks it up at once, without the page
 *   scrolling; anywhere else the page scrolls as usual.
 * - The pointer is forgotten when it leaves the window, so cats do not come over to where it was
 *   last seen.
 */
import type { Pointer } from "../cat/mind";
import type { Rect } from "../core/shapes";
import type { Scene, Target } from "./scene";

const viewNow = (): Rect => ({ x: scrollX, y: scrollY, width: innerWidth, height: innerHeight });

/** Slack around a cat or toy for the pointer, px (more for a finger). */
const HANDLE_PAD = 4;
const TOUCH_PAD = 10;
/** Seconds the mouse rests on a cat or toy before the handle shows. */
const HOVER_DWELL = 0.15;
/** Seconds more before the hint shows over it. */
const HINT_DWELL = 0.55;

/** What the controls ask about the components on stage. */
export interface Company {
  /** The pointer may pick up what this component put on stage. */
  touchable(cast: string): boolean;
  /** The handle's tooltip over what this component put on stage. */
  label(cast: string): string;
}

export class Controls {
  /** The pointer on the screen (client pixels), and when it last moved. */
  #pointer: { cx: number; cy: number; at: number; vx: number; vy: number } | undefined;
  #hovered: { readonly target: Target; readonly since: number } | undefined;
  #touch: number | undefined;
  /** A pick-up just ended a press: its click is swallowed. */
  #swallow = false;
  /** The handle's last style, to write it only when it changes. */
  #placed = "";
  #hinted = "";
  #stops: (() => void)[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly company: Company,
    readonly handle: HTMLElement,
    /** A small label that shows over what the mouse rests on. */
    readonly hint?: HTMLElement,
  ) {
    this.#wireHandle();
  }

  readonly #touchable = (cast: string): boolean => this.company.touchable(cast);

  /** Starts listening to the page. */
  attach(): void {
    if (this.#stops.length > 0) return;
    const on = (
      target: EventTarget,
      type: string,
      listener: (event: Event) => void,
      options?: AddEventListenerOptions,
    ) => {
      target.addEventListener(type, listener, options);
      this.#stops.push(() => target.removeEventListener(type, listener, options));
    };
    on(document, "pointermove", (event) => this.#hover(event as PointerEvent), { passive: true });
    on(document, "pointerout", (event) => {
      if ((event as PointerEvent).relatedTarget === null) this.#forget();
    });
    on(window, "blur", () => this.#forget());
    // A press on a cat or a toy picks it up at once.
    on(document, "pointerdown", (event) => this.#press(event as PointerEvent), { capture: true });
    // The click that ends a pick-up is the stage's, not the page's (a link under a cat).
    on(
      document,
      "click",
      (event) => {
        if (!this.#swallow) return;
        this.#swallow = false;
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true },
    );
    on(document, "scroll", () => this.#scrolled(), { passive: true, capture: true });
    on(document, "touchstart", (event) => this.#touchStart(event as TouchEvent), {
      capture: true,
      passive: false,
    });
    on(document, "touchmove", (event) => this.#touchMove(event as TouchEvent), {
      capture: true,
      passive: false,
    });
    on(document, "touchend", (event) => this.#touchEnd(event as TouchEvent), { capture: true });
    on(document, "touchcancel", (event) => this.#touchEnd(event as TouchEvent), { capture: true });
  }

  /** Stops listening. */
  detach(): void {
    for (const stop of this.#stops.splice(0)) stop();
    this.#touch = undefined;
    this.#pointer = undefined;
    this.#hovered = undefined;
    this.#placed = "";
    this.#hint("");
  }

  #forget() {
    this.#pointer = undefined;
    if (!this.scene.holding) this.#hovered = undefined;
  }

  // ——— The pointer ———

  /** The pointer in page pixels: worked out from the screen each time, so a scroll moves it. */
  pointer(): Pointer | undefined {
    const pointer = this.#pointer;
    if (pointer === undefined) return undefined;
    const still = (performance.now() - pointer.at) / 1000;
    const moving = still < 0.1;
    return {
      x: pointer.cx + scrollX,
      y: pointer.cy + scrollY,
      still,
      vx: moving ? pointer.vx : 0,
      vy: moving ? pointer.vy : 0,
    };
  }

  /** Where the pointer is now, and how fast it got there from where it was. */
  #moved(cx: number, cy: number) {
    const now = performance.now();
    const last = this.#pointer;
    const dt = last === undefined ? 0 : (now - last.at) / 1000;
    let vx = 0;
    let vy = 0;
    if (last !== undefined && dt > 0.001 && dt < 0.12) {
      vx = last.vx * 0.5 + ((cx - last.cx) / dt) * 0.5;
      vy = last.vy * 0.5 + ((cy - last.cy) / dt) * 0.5;
    }
    this.#pointer = { cx, cy, at: now, vx, vy };
  }

  #hover(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    this.#moved(event.clientX, event.clientY);
    if (this.scene.holding) return;
    const target = this.scene.hitTest(
      event.clientX + scrollX,
      event.clientY + scrollY,
      HANDLE_PAD,
      this.#touchable,
    );
    if (target === undefined) this.#hovered = undefined;
    else if (this.#hovered === undefined || !same(this.#hovered.target, target)) {
      this.#hovered = { target, since: seconds() };
    }
  }

  /** The page scrolled under a still pointer: what the hand holds goes along. */
  #scrolled() {
    const pointer = this.#pointer;
    if (pointer !== undefined && this.scene.holding) {
      this.scene.drag(pointer.cx + scrollX, pointer.cy + scrollY, seconds());
    }
  }

  /**
   * The handle sits over the hovered (or held) cat or toy, or nowhere. Hovering, it shows after a
   * short dwell (the pointer passing over a cat does not flash it).
   */
  place(view: Rect): void {
    const held = this.scene.hand.target;
    const hovered = this.#hovered;
    const target = held ?? hovered?.target;
    const pointer = this.pointer();
    const showing =
      target !== undefined &&
      this.scene.alive(target) &&
      (held !== undefined ||
        (hovered !== undefined &&
          seconds() - hovered.since >= HOVER_DWELL &&
          pointer !== undefined &&
          this.scene.under(target, pointer.x, pointer.y, HANDLE_PAD * 2)));
    if (!showing) {
      if (held === undefined && hovered !== undefined) {
        // Gone, or walked out from under the pointer: the dwell starts over when it is back.
        const under =
          pointer !== undefined &&
          this.scene.under(hovered.target, pointer.x, pointer.y, HANDLE_PAD * 2);
        if (!this.scene.alive(hovered.target)) this.#hovered = undefined;
        else if (!under) this.#hovered = { target: hovered.target, since: seconds() };
      }
      this.#write("none");
      this.#hint("");
      return;
    }
    const box = this.scene.boxOf(target);
    const x = Math.round(box.x - view.x - HANDLE_PAD);
    const y = Math.round(box.y - view.y - HANDLE_PAD);
    // The hint: over what the mouse has rested on a little longer, never over what it holds.
    const hinting =
      held === undefined &&
      hovered !== undefined &&
      seconds() - hovered.since >= HOVER_DWELL + HINT_DWELL;
    const label = hinting ? this.company.label(this.scene.castOf(target)) : "";
    this.#hint(label, Math.round(box.x - view.x + box.width / 2), Math.max(4, y - 6));
    this.#write(
      `${Math.round(box.width + HANDLE_PAD * 2)} ${Math.round(box.height + HANDLE_PAD * 2)} ${x} ${y}`,
    );
  }

  /** Writes the handle's place, only when it changed. */
  #write(placed: string) {
    if (placed === this.#placed) return;
    this.#placed = placed;
    const style = this.handle.style;
    if (placed === "none") {
      style.display = "none";
      return;
    }
    const [width, height, x, y] = placed.split(" ");
    style.display = "block";
    style.width = `${width}px`;
    style.height = `${height}px`;
    style.transform = `translate(${x}px, ${y}px)`;
  }

  /** Shows the hint with that text, its bottom center at (x, y) on the screen; hides it when empty. */
  #hint(text: string, x = 0, y = 0) {
    const hint = this.hint;
    if (hint === undefined) return;
    const hinted = text === "" ? "" : `${text}|${x}|${y}`;
    if (hinted === this.#hinted) return;
    this.#hinted = hinted;
    if (text === "") {
      hint.style.opacity = "0";
      return;
    }
    if (hint.textContent !== text) hint.textContent = text;
    hint.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    hint.style.opacity = "1";
  }

  /**
   * A press of the mouse or a pen on a cat or a toy picks it up at once; the handle takes the
   * pointer from there.
   */
  #press(event: PointerEvent) {
    if (event.pointerType !== "mouse") this.#forget();
    if (event.pointerType === "touch" || event.button !== 0) return;
    const x = event.clientX + scrollX;
    const y = event.clientY + scrollY;
    if (!this.scene.grab(x, y, event.timeStamp / 1000, this.#touchable)) return;
    event.preventDefault();
    this.#swallow = true;
    this.#moved(event.clientX, event.clientY);
    this.place(viewNow());
    this.handle.style.cursor = "grabbing";
    try {
      this.handle.setPointerCapture(event.pointerId);
    } catch {
      // A pointer the browser no longer tracks: the drag still follows move events.
    }
  }

  #wireHandle() {
    const handle = this.handle;
    handle.addEventListener("pointermove", (event) => {
      if (!this.scene.holding || event.pointerType === "touch") return;
      this.#moved(event.clientX, event.clientY);
      this.scene.drag(event.clientX + scrollX, event.clientY + scrollY, event.timeStamp / 1000);
    });
    const release = (event: Event) => {
      handle.style.cursor = "grab";
      if (this.scene.holding && this.#touch === undefined) {
        this.scene.release(event.timeStamp / 1000);
      }
    };
    handle.addEventListener("pointerup", release);
    handle.addEventListener("pointercancel", release);
    handle.addEventListener("lostpointercapture", release);
  }

  // ——— Touch ———

  #touchStart(event: TouchEvent) {
    const touch = event.changedTouches[0];
    if (touch === undefined || this.#touch !== undefined || event.touches.length > 1) return;
    const x = touch.clientX + scrollX;
    const y = touch.clientY + scrollY;
    if (this.scene.hitTest(x, y, TOUCH_PAD, this.#touchable) === undefined) return;
    if (!this.scene.grab(x, y, event.timeStamp / 1000, this.#touchable, TOUCH_PAD)) return;
    // The finger is on a cat or a toy: it is picked up, and the page does not scroll.
    event.preventDefault();
    this.#touch = touch.identifier;
  }

  #ownTouch(event: TouchEvent): Touch | undefined {
    if (this.#touch === undefined) return undefined;
    return Array.from(event.changedTouches).find((touch) => touch.identifier === this.#touch);
  }

  #touchMove(event: TouchEvent) {
    const touch = this.#ownTouch(event);
    if (touch === undefined) return;
    event.preventDefault();
    this.scene.drag(touch.clientX + scrollX, touch.clientY + scrollY, event.timeStamp / 1000);
  }

  #touchEnd(event: TouchEvent) {
    if (this.#ownTouch(event) === undefined) return;
    this.#touch = undefined;
    this.scene.release(event.timeStamp / 1000);
  }
}

const seconds = () => performance.now() / 1000;

const same = (a: Target, b: Target): boolean =>
  "toy" in a ? "toy" in b && a.toy === b.toy : "cat" in b && a.cat === b.cat;
