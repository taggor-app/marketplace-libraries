/**
 * One object on the page: a component's content, the pose it stands in, the light drawn over it
 * and the body drawn behind it. It reads its content (`read`), eases toward the pose its view and
 * motion aim at (`step`), writes that pose and the light to its elements and tells the renderer
 * what to draw to match (`write`).
 */
import type { TaDrawing, TaRenderer, TaTone } from "../gl/renderer";
import {
  TA_FINISHES,
  TA_LIGHT,
  taFaceLight,
  taReadLight,
  type TaFaceLight,
  taShadowLight,
  taVividness,
  type TaMaterial,
} from "../math/material";
import { taAutoThickness, taDepths } from "../math/outline";
import {
  TA_FRONT,
  TA_PERSPECTIVE,
  taCssTransform,
  taPlace,
  taProject,
  taRotation,
  taTurn,
  taTurnBack,
  type TaMat3,
  type TaPose,
  type TaVec3,
} from "../math/pose";
import {
  taEasePose,
  taFloatPose,
  taMotionTurn,
  taScrollPose,
  taScrollProgress,
  taTiltPose,
  taReadView,
  taViewTurn,
  type TaMotion,
} from "../math/views";
import {
  taDropShadows,
  taLetterLayers,
  taLettersDepth,
  taLetterStack,
  taSolidLetters,
  taTextShadow,
} from "../math/letters";
import { taHolePath } from "../math/stacking";
import { taCss } from "./colors";
import { taSurvey, type TaPlane, type TaSurvey } from "./survey";
import { taPaintSwatch, type TaSwatch } from "./swatch";

/** What a component says about its object. */
export interface TaConfig {
  /** The view as the page wrote it: a named view or two angles (see `taReadView`). */
  readonly view: string;
  readonly motion: TaMotion;
  /** Depth asked for, px; 0 lets the object choose from its size. */
  readonly thickness: number;
  readonly material: TaMaterial;
  /** How strong the depth of the boxes inside the content is; 0 leaves them flat. */
  readonly relief: number;
  /** How strong the shadow and glow under it are; 0 draws none. */
  readonly shadow: number;
}

/**
 * How an object stood when it said it was ready: with its body drawn (`body`), with the body made
 * of CSS where there is no WebGL (`fallback`), or not drawn in 3D yet (`none`: it is away from
 * the screen, the wait ran out, or the system paints its own colors).
 */
export const TA_DRAWN = ["body", "fallback", "none"] as const;
export type TaDrawn = (typeof TA_DRAWN)[number];

/** The elements of an object, inside its component's shadow root. */
export interface TaElements {
  readonly host: HTMLElement;
  readonly scene: HTMLElement;
  readonly frame: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly object: HTMLElement;
  readonly edge: HTMLElement;
  readonly slot: HTMLSlotElement;
  readonly lights: HTMLElement;
  readonly glaze: HTMLElement;
  readonly sheen: HTMLElement;
  readonly reliefs: HTMLElement;
}

/** What the page's loop knows of the screen for one frame. */
export interface TaScreen {
  readonly width: number;
  readonly height: number;
  /** The root element's own box on screen. */
  readonly root: { readonly left: number; readonly right: number; readonly bottom: number };
  /** Canvas pixels per CSS px. */
  readonly density: number;
  /** Canvas pixels per CSS px for a body in motion. */
  readonly moving: number;
  /** The time, ms. */
  readonly now: number;
  /** Whether many bodies are drawn in this frame: what the page must repaint is then spaced out. */
  readonly busy: boolean;
}

/** An element above an object that clips what overflows it, on one axis or both. */
interface Clipper {
  readonly element: Element;
  readonly x: boolean;
  readonly y: boolean;
}

/** How far a drawing reaches past each edge of the shape, px. */
interface Margins {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const NO_MARGINS: Margins = { left: 0, top: 0, right: 0, bottom: 0 };

/** The step margins grow in, px: an object that moves a little keeps its canvas's size. */
const MARGIN_STEP = 16;

/** The most a canvas reaches past the shape on one side, px. */
const MARGIN_CAP = 360;

/** The most pixels one canvas holds, in millions. */
const MOST_PIXELS = 6;

/** A plane that is not turned. */
const IN_PLANE: TaPlane = { cos: 1, sin: 0, scale: 1 };

/**
 * How the plane of a nested object is turned in the plane of the outermost one: what the 2D
 * transforms of the elements between them add up to.
 *
 * @returns The turn, or `undefined` when something between them turns in 3D, skews, or stretches
 *   one axis more than the other: such a plane cannot be followed.
 */
const planeOf = (host: Element, outermost: Element): TaPlane | undefined => {
  let [a, b, c, d] = [1, 0, 0, 1];
  for (
    let node: Element | null = host, level = 0;
    node !== null && node !== outermost && level < 64;
    level++
  ) {
    const transform = getComputedStyle(node).transform;
    if (transform.startsWith("matrix3d")) return undefined;
    const matrix = /^matrix\(([^,]+),([^,]+),([^,]+),([^,]+),/.exec(transform);
    if (matrix !== null) {
      const [m0 = 1, m1 = 0, m2 = 0, m3 = 1] = matrix.slice(1).map(Number);
      // The outer transform comes after the inner one.
      [a, b, c, d] = [m0 * a + m2 * b, m1 * a + m3 * b, m0 * c + m2 * d, m1 * c + m3 * d];
    }
    node = drawnInside(node);
  }
  const scale = Math.hypot(a, b);
  if (scale < 0.01 || Math.abs(a - d) > 0.01 * scale || Math.abs(b + c) > 0.01 * scale) {
    return undefined;
  }
  return { cos: a / scale, sin: b / scale, scale };
};

/** A direction of the outermost object's plane, as a turned plane inside it sees it. */
const intoPlane = (plane: TaPlane, x: number, y: number): { x: number; y: number } => ({
  x: x * plane.cos + y * plane.sin + 0,
  y: -x * plane.sin + y * plane.cos + 0,
});

/** The public variables a page sets the light with. */
export const TA_LIGHT_ACROSS_VAR = "--ta-light-across";
export const TA_LIGHT_UP_VAR = "--ta-light-up";

/** The eye's distance, px, for an object drawn without perspective. */
const FLAT_PERSPECTIVE = 1e7;

/** The direction shadows fall from on a face turned by `world`, seen from that face. */
const nestedKey = (world: TaMat3, shadowLight: TaVec3, plane: TaPlane): TaVec3 => {
  const seen = taTurnBack(world, shadowLight);
  return { ...intoPlane(plane, seen.x, seen.y), z: Math.max(0.35, seen.z) };
};

/** Milliseconds between two repaints of the light over a moving object, on a busy page. */
const LIGHT_EVERY = 120;

/** Milliseconds between two readings of the same content, at most: quick content waits less. */
const READ_EVERY = 90;

/** The element a node is drawn inside: its slot, its parent, or its shadow root's host. */
const drawnInside = (node: Element): Element | null => {
  const root = node.getRootNode();
  const host = typeof ShadowRoot === "function" && root instanceof ShadowRoot ? root.host : null;
  return node.assignedSlot ?? node.parentElement ?? host;
};

/** The elements above a host that clip their overflow, the page's own viewport left out. */
const clippersOf = (host: HTMLElement): Clipper[] => {
  const page = host.ownerDocument;
  const found: Clipper[] = [];
  for (
    let node = drawnInside(host);
    node !== null && node !== page.documentElement && node !== page.body;
    node = drawnInside(node)
  ) {
    const style = getComputedStyle(node);
    const x = style.overflowX !== "visible" && style.overflowX !== "";
    const y = style.overflowY !== "visible" && style.overflowY !== "";
    if (x || y) found.push({ element: node, x, y });
  }
  return found;
};

/** How much of its depth an object on another one's face keeps while pressed. */
const PRESSED_DEPTH = 0.4;

/** How far, px, an object on another one's face keeps from the bounds of what may show. */
const NESTED_INSET = 2;

const px = (value: number): string => `${String(Math.round(value * 100) / 100)}px`;

/** One object. */
export class TaObject {
  readonly elements: TaElements;
  config: TaConfig;
  /** Whether it is near the screen (the page's observer says so). */
  near = false;
  /** The content must be read again. */
  stale = true;
  /** The content's colors may have changed: read again, but redraw only if they did. */
  tinted = false;
  /** Where it is on the page may have changed: what clips it is measured again. */
  moved = true;
  /** Something changed that needs a new drawing. */
  dirty = true;
  /** Whether its canvas holds a drawing. */
  drawn = false;
  /** Whether it is in motion now: the loop says so before each drawing. */
  moving = false;
  /** Whether its drawing was made coarser, in motion, than the screen can show. */
  coarse = false;
  /** Whether the light over its content waits to catch up with its pose. */
  unlit = false;
  /** Where the pointer is over it, -1..1 on each axis, while it is. */
  pointer: { nx: number; ny: number } | undefined;
  #pressed = false;
  /** The pose it stands in now. */
  pose: TaPose = TA_FRONT;
  /** The pixels its canvas holds, in millions. */
  load = 0.2;
  /** The elements above it that scroll or clip it. */
  clippers: readonly Element[] = [];
  /** The open shadow roots its content was read through. */
  roots: readonly ShadowRoot[] = [];
  /** The object whose content it is part of, when it is nested in one. */
  parent: TaObject | undefined;
  /** The pose of the outermost object it was last drawn for. */
  #stoodOn = "";
  /** How its plane is turned in the plane of the outermost object, by the page's own transforms. */
  #plane: TaPlane = IN_PLANE;
  /** Whether it stands where it cannot be read (turned in 3D or skewed between it and its parent). */
  #lost = false;
  /** Where its face stood off its base when the object around it last read it. */
  #shownAt = { x: 0, y: 0 };
  /** The key light the page gives it. */
  #light: TaVec3 = TA_LIGHT;
  /** Hears, once, that the object is ready. */
  onReady: ((drawn: TaDrawn) => void) | undefined;
  #announced = false;
  /** An offset in time of its own, so neighbours do not float in step. */
  readonly #phase = Math.random() * 20;
  #survey: TaSurvey | undefined;
  #surveyKey = "";
  #swatch: TaSwatch | undefined;
  #swatchCanvas: HTMLCanvasElement | undefined;
  #texture: WebGLTexture | undefined;
  #textureOf: TaRenderer | undefined;
  #textureStale = true;
  #readAt = -Infinity;
  #readCost = 0;
  #litAt = -Infinity;
  #placed = false;
  #progress = 0;
  #clips: Clipper[] = [];
  #clip = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
  /** Where its frame was last placed, px in the scene. */
  #shown = { x: 0, y: 0, width: 0, height: 0 };
  #margins: Margins = NO_MARGINS;
  /** The size the canvas's whole pixels cover, CSS px. */
  #covered = { width: 0, height: 0 };
  /** A reading whose lights are still to be placed. */
  #unlit: TaSurvey | undefined;
  #pen: CanvasRenderingContext2D | null = null;
  #flat: boolean | undefined;
  /** The last text written to each style, so a frame writes only what changed. */
  readonly #written = new Map<string, string>();

  constructor(elements: TaElements, config: TaConfig) {
    this.elements = elements;
    this.config = config;
  }

  /** The content as last read. */
  get survey(): TaSurvey | undefined {
    return this.#survey;
  }

  /** Whether it stands with the body made of CSS, there being no WebGL. */
  get flat(): boolean {
    return this.#flat === true;
  }

  /**
   * The outermost object it is nested in. An object inside another stands on that one's face: it
   * has no pose of its own, and is drawn leaning the way the outermost object is turned.
   */
  get root(): TaObject | undefined {
    let found: TaObject | undefined;
    for (let above = this.parent, level = 0; above !== undefined && level < 8; level++) {
      found = above;
      above = above.parent;
    }
    return found;
  }

  /** Whether it stands where it cannot be followed, and so stays plain content. */
  get lost(): boolean {
    return this.#lost;
  }

  /** Whether its content is text alone: the letters are the object, and no body is drawn. */
  get lettered(): boolean {
    return this.#survey?.letters !== undefined;
  }

  /** Whether it moves by itself now, so the loop keeps running. */
  get restless(): boolean {
    return this.config.motion === "float" && this.parent === undefined;
  }

  /** Whether a scroll changes how it stands or what clips it. */
  get scrolls(): boolean {
    return this.config.motion === "scroll" || this.#clips.length > 0;
  }

  /** Whether a pointer presses it. */
  get pressed(): boolean {
    return this.#pressed;
  }

  set pressed(pressed: boolean) {
    if (pressed === this.#pressed) return;
    this.#pressed = pressed;
    // An object on another one's face sinks into it while pressed: it is drawn again.
    if (this.parent !== undefined) this.dirty = true;
  }

  /** How deep it is, px. */
  get thickness(): number {
    const shape = this.#survey?.shape;
    if (this.config.thickness > 0) return this.config.thickness;
    return shape === undefined ? 16 : taAutoThickness(shape.width, shape.height);
  }

  /** What it is asked to be changed: its content is read and laid out anew. */
  reset(): void {
    this.#surveyKey = "";
    this.stale = true;
    this.dirty = true;
  }

  /**
   * Says the object is ready, once: the content, held unseen until now, shows, and the component
   * tells the page. A first drawing that comes in time fades in; anything later just shows.
   *
   * @param drawn - How it stands.
   */
  announce(drawn: TaDrawn): void {
    if (this.#announced) return;
    this.#announced = true;
    const { scene } = this.elements;
    if (drawn !== "none") scene.setAttribute("data-arrive", "");
    scene.removeAttribute("data-wait");
    this.onReady?.(drawn);
  }

  /** Jumps straight to the aimed pose, without easing (a first placement, reduced motion). */
  snap(): void {
    this.#placed = false;
    this.dirty = true;
  }

  #write(key: string, text: string, apply: (text: string) => void): void {
    if (this.#written.get(key) === text) return;
    this.#written.set(key, text);
    apply(text);
  }

  /**
   * Reads the content: its shape, its colors and the boxes inside it. The pose is taken off for
   * the reading and put back before anything is drawn.
   *
   * @param now - The time, ms.
   * @returns Whether it was read (a reading too soon after the last one waits).
   */
  read(now: number): boolean {
    // Content that is quick to read is read at once, so its light follows it frame by frame (a
    // knob being turned); content that is slow to read is read a few times a second.
    if (now - this.#readAt < Math.min(READ_EVERY, this.#readCost * 4)) return false;
    this.#readAt = now;
    const started = performance.now();
    const { host, slot, object } = this.elements;
    const colorsOnly = this.tinted && !this.stale;
    this.stale = false;
    this.tinted = false;
    const posed = object.style.transform;
    if (posed !== "" && posed !== "none") object.style.transform = "none";
    // Nested, it is read with the objects around it laid flat as well, so that only what the
    // page itself does between them (a turn, most of all) is left to account for.
    const above: { element: HTMLElement; posed: string }[] = [];
    for (let outer = this.parent, level = 0; outer !== undefined && level < 8; level++) {
      const element = outer.elements.object;
      above.push({ element, posed: element.style.transform });
      element.style.transform = "none";
      outer = outer.parent;
    }
    const outermost = this.root;
    const plane = outermost === undefined ? IN_PLANE : planeOf(host, outermost.elements.host);
    this.#plane = plane ?? IN_PLANE;
    this.#lost = plane === undefined;
    const turned = plane !== undefined && (Math.abs(plane.sin) > 0.001 || plane.cos < 0);
    const survey = taSurvey(host, slot, object, turned ? plane : undefined);
    for (const outer of above) outer.element.style.transform = outer.posed;
    // The page's light, as the styles around the object give it.
    const styles = getComputedStyle(host);
    this.#light = taReadLight(
      styles.getPropertyValue(TA_LIGHT_ACROSS_VAR),
      styles.getPropertyValue(TA_LIGHT_UP_VAR),
    );
    if (posed !== "" && posed !== "none") object.style.transform = posed;
    this.#readCost = performance.now() - started;
    const key = JSON.stringify([
      survey.shape,
      survey.ground.color,
      survey.ground.image,
      survey.paints.map((paint) => [paint.x, paint.y, paint.width, paint.height, paint.color]),
      survey.reliefs,
      survey.letters,
      survey.guests,
      this.#light,
      this.#plane,
      this.#lost,
      survey.backdrop,
    ]);
    this.roots = survey.roots;
    if (key === this.#surveyKey && this.#survey !== undefined) {
      // A picture may have loaded since: it is painted again without anything else changing.
      if (!colorsOnly) this.#paint(survey);
      return true;
    }
    this.#surveyKey = key;
    this.#survey = survey;
    this.#paint(survey);
    this.#unlit = survey;
    this.#clips = clippersOf(host);
    this.clippers = this.#clips.map((clipper) => clipper.element);
    this.#margins = NO_MARGINS;
    this.moved = true;
    this.dirty = true;
    return true;
  }

  #paint(survey: TaSurvey): void {
    if (typeof document === "undefined") return;
    this.#swatchCanvas ??= document.createElement("canvas");
    let swatch: TaSwatch | undefined;
    try {
      swatch = taPaintSwatch(survey, this.#swatchCanvas);
    } catch {
      swatch = undefined;
    }
    this.#swatch = swatch;
    this.#textureStale = true;
    this.dirty = true;
  }

  /** Places the light over the shape and over each box with a depth of its own. */
  #layLights(survey: TaSurvey): void {
    const { scene, object, glaze, sheen, edge, reliefs } = this.elements;
    const { shape } = survey;
    const middle = `${px(shape.x + shape.width / 2)} ${px(shape.y + shape.height / 2)}`;
    scene.style.perspectiveOrigin = middle;
    object.style.transformOrigin = middle;
    const radius = shape.radii.map(px).join(" ");
    for (const element of [glaze, sheen, edge]) {
      element.style.left = px(shape.x);
      element.style.top = px(shape.y);
      element.style.width = px(shape.width);
      element.style.height = px(shape.height);
      element.style.borderRadius = radius;
    }
    // The light on the face is cut out under each object nested in the content: an inner object
    // is lit by itself, and must not be lit, or shaded, a second time.
    const holes = survey.guests
      .map((guest) =>
        taHolePath(shape.width, shape.height, {
          ...guest,
          x: guest.x - shape.x,
          y: guest.y - shape.y,
        }),
      )
      .map((path, index) => (index === 0 ? path : path.slice(path.indexOf("Z") + 1)))
      .join("");
    for (const element of [glaze, sheen]) {
      element.style.clipPath = holes === "" ? "" : `path(evenodd, "${holes}")`;
    }
    // Each light sits in a holder that clips it as the content is clipped: by the box that clips
    // the element it lies over, or else by the shape itself. Inside it, one cutter for each box
    // the content paints over that element keeps the light from falling on what lies on top.
    // The holders follow the content's own paint order.
    const wanted = this.config.relief > 0 ? survey.reliefs : [];
    const page = reliefs.ownerDocument;
    const holders = wanted.map((relief) => {
      const within = relief.within ?? shape;
      const holder = page.createElement("div");
      holder.className = "holder";
      holder.style.left = px(within.x);
      holder.style.top = px(within.y);
      holder.style.width = px(within.width);
      holder.style.height = px(within.height);
      holder.style.borderRadius = within.radii.map(px).join(" ");
      let inner: HTMLElement = holder;
      for (const cover of relief.covers) {
        const cutter = page.createElement("div");
        cutter.className = "cutter";
        const hole = taHolePath(within.width, within.height, {
          ...cover,
          x: cover.x - within.x,
          y: cover.y - within.y,
        });
        cutter.style.clipPath = `path(evenodd, "${hole}")`;
        inner.append(cutter);
        inner = cutter;
      }
      const element = page.createElement("div");
      element.className = "relief";
      element.dataset.kind = relief.kind;
      element.toggleAttribute("data-cut", relief.cut !== undefined);
      element.style.clipPath = relief.cut ?? "";
      element.style.left = px(relief.x - within.x);
      element.style.top = px(relief.y - within.y);
      element.style.width = px(relief.width);
      element.style.height = px(relief.height);
      element.style.setProperty("--h", px(relief.lift));
      if (relief.side !== undefined) {
        const depth = relief.lift * 0.9;
        element.style.setProperty("--d", px(depth));
        element.style.setProperty("--side", relief.side);
        // A deep side is made of more layers, so that it never shows as separate copies.
        const count = Math.min(64, Math.ceil(depth / 1.5));
        if (count > 4) {
          element.style.setProperty(
            "--stack",
            Array.from({ length: count }, (_, index) => {
              const share = ((index + 1) / count).toFixed(4);
              return `calc(var(--vx) * ${share}) calc(var(--vy) * ${share}) 0 0 var(--side)`;
            }).join(", "),
          );
        }
      }
      if (relief.turn !== undefined) {
        element.style.transform = relief.turn.transform;
        element.style.transformOrigin = relief.turn.origin;
        element.style.setProperty("--c", relief.turn.cos.toFixed(4));
        element.style.setProperty("--s", relief.turn.sin.toFixed(4));
        element.style.setProperty("--rot", `${relief.turn.degrees.toFixed(2)}deg`);
      }
      element.style.borderRadius = relief.radii.map(px).join(" ");
      inner.append(element);
      return holder;
    });
    reliefs.replaceChildren(...holders);
  }

  /**
   * Reads where it is: how far through the screen, and what the boxes above it let show. Reads
   * only; nothing is written to the page.
   *
   * @param screen - The screen, read once for the frame.
   */
  measure(screen: TaScreen): void {
    const { scene } = this.elements;
    const rect = scene.getBoundingClientRect();
    const scale = scene.offsetWidth > 0 && rect.width > 0 ? rect.width / scene.offsetWidth : 1;
    if (this.config.motion === "scroll") {
      const progress = taScrollProgress(rect.top, rect.height, screen.height);
      if (progress !== this.#progress) this.dirty = true;
      this.#progress = progress;
    }
    let left = -Infinity;
    let top = -Infinity;
    let right = Infinity;
    let bottom = Infinity;
    for (const clipper of this.#clips) {
      const box = clipper.element.getBoundingClientRect();
      const inner = {
        x: box.left + clipper.element.clientLeft,
        y: box.top + clipper.element.clientTop,
      };
      if (clipper.x) {
        left = Math.max(left, inner.x);
        right = Math.min(right, inner.x + clipper.element.clientWidth);
      }
      if (clipper.y) {
        top = Math.max(top, inner.y);
        bottom = Math.min(bottom, inner.y + clipper.element.clientHeight);
      }
    }
    // How the screen maps to the scene, across and down. On another object's face the scene is
    // seen in that one's perspective, so its own box says little about points far past it: the
    // frame, which reaches out to where the bounds are, maps them closer.
    let across = { from: rect.x, scale };
    let down = { from: rect.y, scale };
    const shown = this.#shown;
    if (this.parent !== undefined && shown.width > 0 && shown.height > 0) {
      const drawn = this.elements.frame.getBoundingClientRect();
      if (drawn.width > 0 && drawn.height > 0) {
        const x = drawn.width / shown.width;
        const y = drawn.height / shown.height;
        across = { from: drawn.left - shown.x * x, scale: x };
        down = { from: drawn.top - shown.y * y, scale: y };
      }
    }
    // What the canvas may cover without making the page, or a scrolling box, any larger. A box
    // seen in perspective takes the whole pixels around it in the page's size, so on another
    // object's face it keeps a little off the bounds.
    const inset = this.parent === undefined ? 0 : NESTED_INSET;
    const clip = {
      left: (Math.max(left, Math.min(0, screen.root.left)) + inset - across.from) / across.scale,
      top: (top + inset - down.from) / down.scale,
      right:
        (Math.min(right, Math.max(screen.root.right, screen.width)) - inset - across.from) /
        across.scale,
      bottom:
        (Math.min(bottom, Math.max(screen.root.bottom, screen.height)) - inset - down.from) /
        down.scale,
    };
    const same =
      Math.abs(clip.left - this.#clip.left) < 0.5 &&
      Math.abs(clip.right - this.#clip.right) < 0.5 &&
      (clip.top === this.#clip.top || Math.abs(clip.top - this.#clip.top) < 0.5) &&
      Math.abs(clip.bottom - this.#clip.bottom) < 0.5;
    if (!same) {
      this.#clip = clip;
      // The frame moves, and the object may have to fit a narrower place.
      this.#written.delete("frame");
      this.dirty = true;
    }
    // On another object's face, the frame where it is drawn next maps the bounds closer still: it
    // is measured again until they hold.
    this.moved = !same && this.parent !== undefined;
  }

  /** The pose its view and motion aim at. */
  #aim(time: number, calm: boolean): TaPose {
    const shape = this.#survey?.shape;
    const width = shape?.width ?? 1;
    const height = shape?.height ?? 1;
    const rest: TaPose = {
      ...taViewTurn(taReadView(this.config.view), width, height),
      rise: 0,
      drift: 0,
    };
    // On another object's face it has no pose of its own.
    if (this.parent !== undefined) return TA_FRONT;
    if (calm) return rest;
    const turn = taMotionTurn(width, height);
    switch (this.config.motion) {
      case "tilt": {
        const tilted =
          this.pointer === undefined
            ? rest
            : taTiltPose(rest, turn, this.pointer.nx, this.pointer.ny);
        // Pressed, it is pushed back toward the floor, which stays where it was.
        return this.pressed ? { ...tilted, rise: -Math.min(16, this.thickness * 0.4) } : tilted;
      }
      case "scroll":
        return taScrollPose(rest, turn, this.#progress);
      case "float":
        return taFloatPose(rest, turn, time + this.#phase);
      default:
        return rest;
    }
  }

  /**
   * Eases toward the aimed pose.
   *
   * @param time - Seconds.
   * @param dt - Seconds since the last step.
   * @param calm - Whether the visitor asks for less motion: it holds its view, still.
   * @returns Whether it still moves.
   */
  step(time: number, dt: number, calm: boolean): boolean {
    const target = this.#aim(time, calm);
    const root = this.root;
    if (root !== undefined) {
      // It follows the object it stands on: whenever that one turns, it is measured again (the turn
      // moves it on the screen, so what the page lets show of it changes) and drawn again.
      const stoodOn = `${String(root.pose.pitch)},${String(root.pose.yaw)}`;
      if (stoodOn !== this.#stoodOn) {
        this.dirty = true;
        this.moved = true;
      }
      this.#stoodOn = stoodOn;
    }
    const before = this.pose;
    let moving = false;
    if (!this.#placed || calm || this.config.motion === "float") {
      this.pose = target;
    } else {
      const eased = taEasePose(before, target, dt);
      this.pose = eased.pose;
      moving = eased.moving;
    }
    this.#placed = true;
    if (
      before.pitch !== this.pose.pitch ||
      before.yaw !== this.pose.yaw ||
      before.rise !== this.pose.rise ||
      before.drift !== this.pose.drift
    ) {
      this.dirty = true;
    }
    return moving;
  }

  /**
   * How much smaller the object must be drawn so that, as it stands now, its face and walls stay
   * inside what the page lets show. A turned face reaches a little past its own box, and at the
   * page's edge that would make the page scroll; rather than cut the content there, the whole
   * object is drawn a hair smaller, as if it had stepped back.
   *
   * @param rotation - The pose's rotation.
   */
  #fitScale(rotation: TaMat3): number {
    const shape = this.#survey?.shape;
    if (shape === undefined) return 1;
    const clip = this.#clip;
    const thickness = this.thickness;
    const halfWidth = shape.width / 2;
    const halfHeight = shape.height / 2;
    let left = halfWidth;
    let top = halfHeight;
    let right = halfWidth;
    let bottom = halfHeight;
    for (const z of [0, -thickness]) {
      for (const x of [-halfWidth, halfWidth]) {
        for (const y of [-halfHeight, halfHeight]) {
          const seen = taProject(taPlace(rotation, this.pose, { x, y, z }));
          left = Math.max(left, -seen.x);
          right = Math.max(right, seen.x);
          top = Math.max(top, -seen.y);
          bottom = Math.max(bottom, seen.y);
        }
      }
    }
    // The room from the middle of the shape to each bound, less a px for rounding.
    const room = (bound: number, half: number, reach: number): number =>
      reach <= half ? 1 : (Math.max(half, bound) - 1) / reach;
    const fit = Math.min(
      1,
      room(shape.x + halfWidth - clip.left, halfWidth, left),
      room(clip.right - shape.x - halfWidth, halfWidth, right),
      room(shape.y + halfHeight - clip.top, halfHeight, top),
      room(clip.bottom - shape.y - halfHeight, halfHeight, bottom),
    );
    return Math.max(0.8, Math.round(fit * 10000) / 10000);
  }

  /** The area of the scene the canvas covers, px from the shape's top-left corner. */
  #area(): { x: number; y: number; width: number; height: number } {
    const shape = this.#survey?.shape;
    const margins = this.#margins;
    return {
      x: -margins.left,
      y: -margins.top,
      width: (shape?.width ?? 0) + margins.left + margins.right,
      height: (shape?.height ?? 0) + margins.top + margins.bottom,
    };
  }

  /** Places the canvas over its area, inside a frame that shows only what may show. */
  #placeCanvas(): void {
    const shape = this.#survey?.shape;
    if (shape === undefined) return;
    const { frame, canvas } = this.elements;
    const area = this.#area();
    const x = shape.x + area.x;
    const y = shape.y + area.y;
    const left = Math.max(x, this.#clip.left);
    const top = Math.max(y, this.#clip.top);
    const right = Math.min(x + area.width, this.#clip.right);
    const bottom = Math.min(y + area.height, this.#clip.bottom);
    const shown =
      right <= left || bottom <= top
        ? { x, y, width: 0, height: 0 }
        : { x: left, y: top, width: right - left, height: bottom - top };
    this.#write(
      "frame",
      [
        shown.x,
        shown.y,
        shown.width,
        shown.height,
        x,
        y,
        this.#covered.width,
        this.#covered.height,
      ].join(),
      () => {
        this.#shown = shown;
        frame.style.left = px(shown.x);
        frame.style.top = px(shown.y);
        frame.style.width = px(shown.width);
        frame.style.height = px(shown.height);
        canvas.style.left = px(x - shown.x);
        canvas.style.top = px(y - shown.y);
        canvas.style.width = `${String(this.#covered.width)}px`;
        canvas.style.height = `${String(this.#covered.height)}px`;
      },
    );
  }

  /**
   * Writes the pose and the light to the page, and says what the renderer must draw to match.
   * Writes only: everything it needs of the page was read before.
   *
   * @param renderer - The page's renderer, or `null` without WebGL.
   * @param screen - The screen.
   * @returns The drawing, when there is something to draw.
   */
  write(renderer: TaRenderer | null, screen: TaScreen): TaDrawing | undefined {
    const survey = this.#survey;
    if (survey === undefined) return undefined;
    const { shape } = survey;
    if (shape.width < 2 || shape.height < 2) return undefined;
    const { scene, object, lights, glaze, edge, canvas } = this.elements;
    // Where it cannot be followed it stays plain content, rather than be drawn wrong.
    this.#write("plain", String(this.#lost), (text) => {
      scene.toggleAttribute("data-plain", text === "true");
      if (text === "true") object.style.transform = "none";
      this.#written.delete("transform");
    });
    if (this.#lost) {
      if (this.drawn) this.release();
      return undefined;
    }
    const { config, pose } = this;
    const finish = TA_FINISHES[config.material];
    if (this.#unlit !== undefined) {
      this.#layLights(this.#unlit);
      this.#unlit = undefined;
    }
    const rotation = taRotation(pose.pitch, pose.yaw);
    // Nested, it stands on the face of the outermost object: that one's turn is how its sides
    // show and how it is lit, and its own face is only moved off its base, never turned again.
    const root = this.root;
    const world = root === undefined ? rotation : taRotation(root.pose.pitch, root.pose.yaw);
    // Where the page turns its plane inside the outermost object's, everything it is drawn with
    // is turned back: the way its sides show, the light, the way its shadows fall.
    const plane = this.#plane;
    const lean = intoPlane(
      plane,
      -world[2] / Math.max(0.3, world[0]),
      -world[5] / Math.max(0.3, world[4]),
    );
    const faceLight = (): TaFaceLight => {
      const lit = taFaceLight(world, this.#light);
      const across = intoPlane(plane, lit.x, lit.y);
      return {
        ...across,
        angle: lit.angle - (Math.atan2(plane.sin, plane.cos) * 180) / Math.PI,
        gain: lit.gain,
      };
    };
    const fit = root === undefined ? this.#fitScale(rotation) : 1;
    // Pressed, an object standing on another one sinks toward it, as a key goes down; one that
    // stands alone sinks with its pose instead.
    const sunk = root !== undefined && this.pressed && config.motion === "tilt";
    const thickness = this.thickness * fit * (sunk ? PRESSED_DEPTH : 1);
    const depths = taDepths(thickness, finish.bevel);
    const { letters } = survey;
    const lettersDepth =
      letters === undefined
        ? 0
        : taLettersDepth(letters.size, config.thickness) * Math.min(1.5, config.relief);
    // How far its face stands off its base, in the plane of the face under it.
    const stand = root === undefined ? 0 : letters === undefined ? thickness : lettersDepth;

    this.#write(
      "transform",
      root === undefined
        ? taCssTransform(pose, fit)
        : `translate(${px(-lean.x * stand)}, ${px(-lean.y * stand)})`,
      (text) => {
        object.style.transform = text;
        // Its face moved: the object around it cuts its own light out where the face is now,
        // once the face has moved far enough to tell.
        const at = { x: -lean.x * stand, y: -lean.y * stand };
        if (
          this.parent !== undefined &&
          Math.hypot(at.x - this.#shownAt.x, at.y - this.#shownAt.y) > 1.5
        ) {
          this.#shownAt = at;
          this.parent.stale = true;
        }
      },
    );
    // Text alone: the letters are made solid by shadows of their own, and nothing is drawn
    // behind them. Long or small text only takes the pose.
    const mode = letters === undefined ? "" : letters.clipped ? "clipped" : "plain";
    this.#write("letters", mode, (text) => {
      if (text === "") object.removeAttribute("data-letters");
      else object.setAttribute("data-letters", text);
    });
    if (letters !== undefined) {
      const lit = faceLight();
      const lettersFall = { x: -lit.x, y: -lit.y };
      const solid = config.relief > 0 && taSolidLetters(letters);
      const layers = !solid
        ? []
        : root === undefined
          ? taLetterLayers(
              rotation,
              lettersDepth,
              letters.tone,
              config.shadow,
              !letters.clipped,
              lettersFall,
            )
          : taLetterStack(
              lean.x * lettersDepth,
              lean.y * lettersDepth,
              lettersDepth,
              letters.tone,
              config.shadow,
              !letters.clipped,
              lettersFall,
            );
      this.#write(
        "solid",
        letters.clipped ? taDropShadows(layers) : taTextShadow(layers),
        (text) => {
          object.style.setProperty("--ta-letters", text);
        },
      );
      if (this.drawn) this.release();
      this.dirty = false;
      return undefined;
    }
    this.#write("emboss", String(Math.min(2, config.relief)), (text) => {
      object.style.setProperty("--ta-k", text);
      lights.style.setProperty("--k", text);
    });
    // The light over the content is repainted by the page, not by the GPU: it follows the pose
    // in small steps, each too small to see, so a slow motion repaints it a few times a second.
    const seen = faceLight();
    // The way shadows fall across the face, away from the light.
    const fall = { x: -seen.x, y: -seen.y };
    // Which way a thing that stands out of the face shows its side, per px of its depth.
    const side = { x: Math.round(lean.x * 25) / 25 + 0, y: Math.round(lean.y * 25) / 25 + 0 };
    const light = {
      x: Math.round(seen.x * 25) / 25,
      y: Math.round(seen.y * 25) / 25,
      angle: Math.round(seen.angle / 3) * 3,
      gain: Math.round(seen.gain * 60) / 60,
    };
    // On a page where many objects move at once, each one's light is repainted a few times a
    // second and once more when it comes to rest.
    const lightKey = [light.x, light.y, light.angle, light.gain, side.x, side.y].join();
    const held =
      this.moving &&
      screen.busy &&
      screen.now - this.#litAt < LIGHT_EVERY &&
      this.#written.has("light") &&
      this.#written.get("light") !== lightKey;
    this.unlit = held;
    if (!held && this.#written.get("light") !== lightKey) this.#litAt = screen.now;
    if (!held)
      this.#write("light", lightKey, () => {
        lights.style.setProperty("--ex", String(side.x));
        lights.style.setProperty("--ey", String(side.y));
        lights.style.setProperty("--lx", String(light.x));
        lights.style.setProperty("--ly", String(light.y));
        lights.style.setProperty("--la", `${String(light.angle)}deg`);
        // Turned toward the light the face brightens, turned away it dims.
        const wash = Math.min(0.3, Math.abs(light.gain) * (light.gain > 0 ? 1.1 : 0.9));
        lights.style.setProperty(
          "--wash",
          light.gain > 0
            ? `rgb(255 255 255 / ${wash.toFixed(3)})`
            : `rgb(0 0 0 / ${wash.toFixed(3)})`,
        );
        lights.style.setProperty("--sheen", Math.max(0.2, 1 + light.gain * 2.5).toFixed(3));
      });
    this.#write(
      "finish",
      `${String(finish.face)},${String(depths.bevel)},${String(finish.ring)}`,
      () => {
        lights.style.setProperty("--f", String(finish.face));
        glaze.style.setProperty("--ring", String(finish.ring));
        glaze.style.setProperty("--b", px(depths.bevel));
      },
    );

    const halfWidth = (shape.width / 2) * fit;
    const halfHeight = (shape.height / 2) * fit;
    const swatch = this.#swatch;
    const tone = swatch?.tone ?? survey.backdrop;
    const vivid = taVividness(tone.r, tone.g, tone.b);
    const backdropLight =
      (survey.backdrop.r * 0.299 + survey.backdrop.g * 0.587 + survey.backdrop.b * 0.114) / 255;

    const flat = renderer === null;
    if (flat !== this.#flat) {
      this.#flat = flat;
      scene.toggleAttribute("data-flat", flat);
    }
    if (renderer === null) {
      // The body as an extrusion of hard shadows, the same corners as the content.
      const dx = thickness * lean.x;
      const dy = thickness * lean.y;
      const steps = Math.max(1, Math.min(16, Math.ceil(Math.hypot(dx, dy))));
      const layers: string[] = [];
      for (let step = 1; step <= steps; step++) {
        const share = step / steps;
        const dim = 0.72 - 0.3 * share;
        layers.push(
          `${px(dx * share)} ${px(dy * share)} 0 0 ${taCss({ r: tone.r * dim, g: tone.g * dim, b: tone.b * dim, a: 1 })}`,
        );
      }
      if (config.shadow > 0) {
        const dark = Math.min(0.6, 0.3 * config.shadow).toFixed(3);
        layers.push(
          `${px(dx * 1.2 + fall.x * thickness * 0.35)} ${px(dy * 1.2 + fall.y * thickness * 0.35)} ${px(10 + thickness * 0.8)} rgb(0 0 0 / ${dark})`,
        );
      }
      this.#write("edge", layers.join(", "), (text) => {
        edge.style.setProperty("--ta-edge", text);
      });
      this.drawn = false;
      return undefined;
    }

    // The floor lies behind the object as its view has it; a motion turns the object over it.
    const rest = taViewTurn(taReadView(config.view), shape.width, shape.height);
    const floorUp =
      root === undefined
        ? taTurn(taRotation(rest.pitch, rest.yaw), { x: 0, y: 0, z: 1 })
        : { x: 0, y: 0, z: 1 };
    let lowest = Infinity;
    const boxHalfWidth = shape.width / 2;
    const boxHalfHeight = shape.height / 2;
    let minX = -boxHalfWidth;
    let minY = -boxHalfHeight;
    let maxX = boxHalfWidth;
    let maxY = boxHalfHeight;
    for (const z of [0, -thickness]) {
      for (const x of [-halfWidth, halfWidth]) {
        for (const y of [-halfHeight, halfHeight]) {
          const placed = taPlace(rotation, pose, { x, y, z });
          lowest = Math.min(
            lowest,
            placed.x * floorUp.x + placed.y * floorUp.y + placed.z * floorUp.z,
          );
          // Nested, its face is drawn off its base and nothing is seen in perspective.
          const seen =
            root === undefined
              ? taProject(placed)
              : { x: x - lean.x * (thickness + z), y: y - lean.y * (thickness + z) };
          minX = Math.min(minX, seen.x);
          minY = Math.min(minY, seen.y);
          maxX = Math.max(maxX, seen.x);
          maxY = Math.max(maxY, seen.y);
        }
      }
    }
    // The floor is where the object stands at rest: pushed back, it comes nearer its shadow,
    // never through the floor.
    const resting = lowest - pose.rise * floorUp.z;
    const floorAt =
      root === undefined
        ? Math.min(lowest - 0.5, resting - 1.5 - thickness * 0.06)
        : -thickness - 0.5;
    const glowing = config.shadow > 0 && vivid > 0.12;
    // What the shadow and the glow reach past the body: more for a deeper one, within bounds.
    const deep = Math.min(thickness, 90);
    const reach = config.shadow <= 0 ? 4 : glowing ? 34 + deep * 0.95 : 24 + deep * 0.8;
    const grow = (held: number, needed: number): number =>
      Math.max(held, Math.min(MARGIN_CAP, Math.ceil((needed + reach) / MARGIN_STEP) * MARGIN_STEP));
    this.#margins = {
      left: grow(this.#margins.left, -boxHalfWidth - minX),
      top: grow(this.#margins.top, -boxHalfHeight - minY),
      right: grow(this.#margins.right, maxX - boxHalfWidth),
      bottom: grow(this.#margins.bottom, maxY - boxHalfHeight),
    };
    const area = this.#area();
    // A body in motion is drawn a little coarser, and at the screen's full sharpness once it rests.
    const ratio = Math.min(
      this.moving ? Math.min(screen.density, screen.moving) : screen.density,
      renderer.maxSide / Math.max(area.width, area.height),
      Math.sqrt((MOST_PIXELS * 1e6) / Math.max(1, area.width * area.height)),
    );
    const width = Math.max(1, Math.round(area.width * ratio));
    const height = Math.max(1, Math.round(area.height * ratio));
    this.load = (width * height) / 1e6;
    this.coarse = this.moving && screen.moving < screen.density;
    this.#covered = { width: width / ratio, height: height / ratio };
    this.#placeCanvas();

    if (this.#texture === undefined || this.#textureOf !== renderer || this.#textureStale) {
      const source = swatch?.canvas;
      const reuse = this.#textureOf === renderer ? this.#texture : undefined;
      this.#texture = source === undefined ? undefined : renderer.swatch(source, reuse);
      this.#textureOf = renderer;
      this.#textureStale = false;
    }
    this.#pen ??= canvas.getContext("2d");
    if (this.#texture === undefined || this.#pen === null) return undefined;

    const shadowLight = taShadowLight(this.#light);
    const dimmed = backdropLight < 0.35;
    // A small vivid thing glows like a lamp; a large one only tints the floor around it.
    const compact = Math.max(0.45, Math.min(1, 220 / Math.max(shape.width, shape.height)));
    const shade: TaTone = [
      (tone.r / 255) * 0.22 * vivid,
      (tone.g / 255) * 0.22 * vivid,
      (tone.b / 255) * 0.22 * vivid,
      Math.min(1, config.shadow * (dimmed ? 0.95 : 0.62)),
    ];
    const glow: TaTone = [
      tone.r / 255,
      tone.g / 255,
      tone.b / 255,
      glowing ? Math.min(0.9, config.shadow * vivid * (dimmed ? 0.85 : 0.4) * compact) : 0,
    ];
    this.drawn = true;
    return {
      target: this.#pen,
      width,
      height,
      // The canvas's pixels are whole: the area is exactly what they cover.
      area: [-boxHalfWidth + area.x, -boxHalfHeight + area.y, width / ratio, height / ratio],
      halfWidth,
      halfHeight,
      radii: [
        shape.radii[0] * fit,
        shape.radii[1] * fit,
        shape.radii[2] * fit,
        shape.radii[3] * fit,
      ],
      depths,
      rotation,
      // Its surfaces, turned into the outermost plane by the page, then by that plane's pose.
      turn: [
        world[0] * plane.cos + world[1] * plane.sin,
        -world[0] * plane.sin + world[1] * plane.cos,
        world[2],
        world[3] * plane.cos + world[4] * plane.sin,
        -world[3] * plane.sin + world[4] * plane.cos,
        world[5],
        world[6] * plane.cos + world[7] * plane.sin,
        -world[6] * plane.sin + world[7] * plane.cos,
        world[8],
      ],
      lean: root === undefined ? [0, 0] : [lean.x, lean.y],
      drift: pose.drift,
      rise: pose.rise,
      // Nested, it is drawn without perspective: the face it stands on brings its own.
      perspective: root === undefined ? TA_PERSPECTIVE : FLAT_PERSPECTIVE,
      floorUp,
      floorAt,
      key:
        root === undefined
          ? { ...shadowLight, z: Math.max(0.35, shadowLight.z) }
          : nestedKey(world, shadowLight, plane),
      swatch: this.#texture,
      plain:
        swatch?.solid === true
          ? undefined
          : [survey.backdrop.r / 255, survey.backdrop.g / 255, survey.backdrop.b / 255],
      finish,
      light: this.#light,
      shade,
      glow,
    };
  }

  /** Lets the canvas's memory go while the object is away from the screen. */
  release(): void {
    const { canvas } = this.elements;
    canvas.width = 0;
    canvas.height = 0;
    this.#margins = NO_MARGINS;
    this.#written.delete("frame");
    this.drawn = false;
    this.dirty = true;
  }

  /** Forgets the texture of a renderer that is gone. */
  forget(): void {
    this.#texture = undefined;
    this.#textureOf = undefined;
    this.#textureStale = true;
    this.dirty = true;
  }

  /** Lets everything go: the object left the page. */
  dispose(): void {
    if (this.#texture !== undefined) this.#textureOf?.release(this.#texture);
    this.forget();
    this.release();
    this.elements.reliefs.replaceChildren();
  }
}
