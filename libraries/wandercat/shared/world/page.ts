/**
 * The page as a world. Reads what the visitor sees (boxes, borders, images, the letters of the
 * text) and paints the solid parts into a grid, by the rules in `surfaces.ts`.
 *
 * - boxes and borders become shapes, rounded corners included;
 * - letters are drawn with the page's own font into a canvas, so characters stand on the real
 *   shape of each glyph;
 * - images, video, canvas and inline SVG are solid boxes: they are visible content whose colors
 *   cannot be read;
 * - other components' open shadow roots are read too; Wandercat's own components and anything
 *   fixed or sticky to the screen are left out (they move with the view, not the page).
 *
 * The grid is read again when the page changes (content, layout, fonts, the window's size).
 */
import { parseColor, over, TRANSPARENT, WHITE, type Rgba } from "../core/color";
import type { Corners, Rect, Sides } from "../core/shapes";
import { boxShapes, textIsSolid, type BorderFacts, type BoxFacts } from "./surfaces";
import { EMPTY, Grid, walled, type World, type WorldSource } from "./world";

/** How far an axis a box does not clip reaches each way, page pixels: past any page. */
const UNCLIPPED = 1e7;

/** Page pixels per grid cell. */
export const CELL = 2;
/** Canvas pixels the alpha of a glyph must reach for its cell to be solid. */
const GLYPH_ALPHA = 80;
/** The tallest grid a canvas can hold; taller pages get coarser cells. */
const MAX_ROWS = 16000;
/** The most cells (canvas pixels) a grid may have, well under browsers' canvas limits. */
const MAX_CELLS = 4_000_000;
/** A change is read after the page is quiet this long, ms... */
const QUIET_MS = 150;
/** ...or after this long at most, on a page that never stops changing. */
const MOST_WAIT_MS = 1000;

const SOLID_CONTENT = new Set(["img", "svg", "video", "canvas", "picture", "iframe", "object"]);
const SKIPPED = new Set([
  "script",
  "style",
  "noscript",
  "template",
  "head",
  "title",
  "meta",
  "link",
]);

const color = (value: string): Rgba => parseColor(value) ?? TRANSPARENT;

/** The element above, across shadow roots. */
const parentOf = (element: Element): Element | null => {
  if (element.parentElement !== null) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
};

/**
 * Computed styles, opacities and backdrops of one reading of the page, each worked out once per
 * element: every element asks about its ancestors, and they share most of them.
 */
class Styles {
  readonly #styles = new Map<Element, CSSStyleDeclaration>();
  readonly #opacity = new Map<Element, number>();
  readonly #behind = new Map<Element, Rgba>();
  readonly #clip = new Map<Element, Rect | undefined>();

  of(element: Element): CSSStyleDeclaration {
    let style = this.#styles.get(element);
    if (style === undefined) {
      style = getComputedStyle(element);
      this.#styles.set(element, style);
    }
    return style;
  }

  /** The element's opacity times all its ancestors'. */
  opacity(element: Element): number {
    const known = this.#opacity.get(element);
    if (known !== undefined) return known;
    const own = Number(this.of(element).opacity) || 0;
    const parent = parentOf(element);
    const opacity = own === 0 || parent === null ? own : own * this.opacity(parent);
    this.#opacity.set(element, opacity);
    return opacity;
  }

  /**
   * The part of the page an element can show in, page pixels: the intersection of the boxes of
   * every ancestor that clips its content (`overflow` other than visible, or a `clip-path`).
   * Undefined when nothing clips it.
   */
  clipOf(element: Element): Rect | undefined {
    if (this.#clip.has(element)) return this.#clip.get(element);
    const parent = parentOf(element);
    let clip = parent === null ? undefined : this.clipOf(parent);
    if (parent !== null) {
      const style = this.of(parent);
      const clipsX = style.overflowX !== "visible" || style.clipPath !== "none";
      const clipsY = style.overflowY !== "visible" || style.clipPath !== "none";
      if ((clipsX || clipsY) && parent !== document.documentElement && parent !== document.body) {
        const box = parent.getBoundingClientRect();
        // An axis it does not clip (`overflow-x: clip` leaves y visible) is open on both sides:
        // finite, so that an edge (x + width) never comes out as -Infinity + Infinity.
        const own: Rect = {
          x: clipsX ? box.left + scrollX : -UNCLIPPED,
          y: clipsY ? box.top + scrollY : -UNCLIPPED,
          width: clipsX ? box.width : 2 * UNCLIPPED,
          height: clipsY ? box.height : 2 * UNCLIPPED,
        };
        clip = clip === undefined ? own : intersect(clip, own);
      }
    }
    this.#clip.set(element, clip);
    return clip;
  }

  /** The opaque color behind an element's content: its own background over what is behind it. */
  backdrop(element: Element | null): Rgba {
    if (element === null) return WHITE;
    const known = this.#behind.get(element);
    if (known !== undefined) return known;
    const background = color(this.of(element).backgroundColor);
    const below = background[3] >= 1 ? WHITE : this.backdrop(parentOf(element));
    const result = background[3] > 0 ? over(background, below) : below;
    this.#behind.set(element, result);
    return result;
  }
}

/** The overlap of two rects (an empty one has a size of 0 or less). */
const intersect = (a: Rect, b: Rect): Rect => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  };
};

/** Whether a layer hides what is under it: shown, nearly opaque, with an opaque fill. */
/**
 * Whether a layer stuck to the screen hides what scrolls under it: one mostly opaque, or one that
 * blurs what is behind it (a frosted header).
 */
const opaqueLayer = (element: Element, style: CSSStyleDeclaration, styles: Styles): boolean => {
  if (style.visibility !== "visible" || styles.opacity(element) < 0.95) return false;
  const fill = color(style.backgroundColor)[3];
  const blurred = (style.backdropFilter || "none") !== "none";
  return fill >= 0.8 || (blurred && fill >= 0.3);
};

/**
 * The world as the visitor sees it through the view: what the opaque layers stuck to the screen
 * cover (a sticky header) is air, wherever the page is scrolled. `view` is read live.
 */
const uncovered = (world: World, covers: readonly Rect[], view: () => Rect): World => {
  if (covers.length === 0) return world;
  return {
    solidAt(x, y) {
      const { x: left, y: top } = view();
      const cx = x - left;
      const cy = y - top;
      for (const cover of covers) {
        if (
          cx >= cover.x &&
          cx < cover.x + cover.width &&
          cy >= cover.y &&
          cy < cover.y + cover.height
        ) {
          return false;
        }
      }
      return world.solidAt(x, y);
    },
  };
};

const radius = (value: string, size: number): number => {
  const first = value.split(" ")[0] ?? "0";
  return first.endsWith("%") ? (parseFloat(first) / 100) * size : parseFloat(first) || 0;
};

const SIDES = ["Top", "Right", "Bottom", "Left"] as const;

const boxFacts = (
  element: Element,
  style: CSSStyleDeclaration,
  scroll: Rect,
  styles: Styles,
): BoxFacts => {
  const client = element.getBoundingClientRect();
  const rect = {
    x: client.left + scroll.x,
    y: client.top + scroll.y,
    width: client.width,
    height: client.height,
  };
  const corners: Corners = [
    radius(style.borderTopLeftRadius, rect.width),
    radius(style.borderTopRightRadius, rect.width),
    radius(style.borderBottomRightRadius, rect.width),
    radius(style.borderBottomLeftRadius, rect.width),
  ];
  const borders = SIDES.map((side): BorderFacts => ({
    width: parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) || 0,
    color: color(style.getPropertyValue(`border-${side.toLowerCase()}-color`)),
    drawn: !["none", "hidden"].includes(
      style.getPropertyValue(`border-${side.toLowerCase()}-style`),
    ),
  })) as unknown as Sides<BorderFacts>;
  const solidContent = SOLID_CONTENT.has(element.localName);
  const pictured = style.backgroundImage !== "none" && style.backgroundImage !== "";
  return {
    rect,
    corners,
    // Content whose colors cannot be read counts as fully drawn.
    background: solidContent || pictured ? [0, 0, 0, 1] : color(style.backgroundColor),
    borders,
    opacity: styles.opacity(element),
    behind: solidContent || pictured ? WHITE : styles.backdrop(parentOf(element)),
    shown: style.visibility === "visible",
  };
};

export interface ReadOptions {
  /** Elements left out with everything inside them (the theater leaves out its own components). */
  readonly skip?: (element: Element) => boolean;
  /**
   * Told the opaque layers fixed or stuck to the screen (a sticky header), in screen pixels:
   * whatever scrolls under them is hidden, so it is not ground.
   */
  readonly covers?: (covers: readonly Rect[]) => void;
  /** Told the document and the open shadow roots read, so they can be watched for changes. */
  readonly roots?: (roots: readonly (Document | ShadowRoot)[]) => void;
}

/** Every element of a document or shadow root, going into open shadow roots, minus skipped ones. */
const collect = (
  root: Document | ShadowRoot,
  skip: (element: Element) => boolean,
  out: { elements: Element[]; roots: (Document | ShadowRoot)[]; covers: Rect[] },
  skipped: Set<Element>,
  styles: Styles,
) => {
  out.roots.push(root);
  for (const element of root.querySelectorAll("*")) {
    const parent = parentOf(element);
    if (parent !== null && skipped.has(parent)) {
      skipped.add(element);
      continue;
    }
    if (SKIPPED.has(element.localName) || skip(element)) {
      skipped.add(element);
      continue;
    }
    const style = styles.of(element);
    if (style.display === "none") {
      skipped.add(element);
      continue;
    }
    if (style.position === "fixed" || style.position === "sticky") {
      // It moves with the screen, not the page: never ground. Opaque, it hides what scrolls under it.
      skipped.add(element);
      if (opaqueLayer(element, style, styles)) out.covers.push(element.getBoundingClientRect());
      continue;
    }
    const clip = styles.clipOf(element);
    // Wholly cut off by a clipping box (a collapsed panel, a carousel's other slides): air.
    if (clip !== undefined && (clip.width <= 0 || clip.height <= 0)) {
      skipped.add(element);
      continue;
    }
    out.elements.push(element);
    if (element.shadowRoot !== null) collect(element.shadowRoot, skip, out, skipped, styles);
  }
};

const paintText = (
  pen: CanvasRenderingContext2D,
  root: Document | ShadowRoot,
  skipped: Set<Element>,
  scroll: Rect,
  styles: Styles,
) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node as Text;
    const parent = text.parentElement;
    if (parent === null || skipped.has(parent) || text.data.trim() === "") continue;
    const style = styles.of(parent);
    const solid = textIsSolid({
      color: color(style.webkitTextFillColor || style.color),
      opacity: styles.opacity(parent),
      behind: styles.backdrop(parent),
      shown: style.visibility === "visible",
    });
    if (!solid) continue;
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const metrics = pen.measureText("Mg");
    const ascent = metrics.fontBoundingBoxAscent;
    const descent = metrics.fontBoundingBoxDescent;
    const transform = style.textTransform;
    const clip = styles.clipOf(parent);
    pen.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    const cased = (part: string, first = true) =>
      transform === "uppercase"
        ? part.toUpperCase()
        : transform === "lowercase"
          ? part.toLowerCase()
          : transform === "capitalize" && first
            ? part.charAt(0).toUpperCase() + part.slice(1)
            : part;
    const visible = (rect: DOMRect) => {
      if (clip === undefined) return true;
      const x = rect.left + rect.width / 2 + scroll.x;
      const y = rect.top + rect.height / 2 + scroll.y;
      return x >= clip.x && x <= clip.x + clip.width && y >= clip.y && y <= clip.y + clip.height;
    };
    const draw = (part: string, rect: DOMRect, first = true) => {
      const baseline = rect.top + (rect.height - (ascent + descent)) / 2 + ascent;
      pen.fillText(cased(part, first), rect.left + scroll.x, baseline + scroll.y);
    };
    // A word at a time, in one piece when it sits on one line; a word broken across lines (or
    // hyphenated) is laid out a letter at a time.
    for (const word of text.data.matchAll(/\S+/gu)) {
      const start = word.index;
      range.setStart(text, start);
      range.setEnd(text, start + word[0].length);
      const rects = range.getClientRects();
      const whole = rects[0];
      if (rects.length === 1 && whole !== undefined) {
        if (whole.width > 0 && visible(whole)) draw(word[0], whole);
        continue;
      }
      let index = start;
      for (const char of word[0]) {
        range.setStart(text, index);
        range.setEnd(text, index + char.length);
        const rect = range.getClientRects()[0];
        if (rect !== undefined && rect.width > 0 && visible(rect))
          draw(char, rect, index === start);
        index += char.length;
      }
    }
  }
};

/** Reads the whole page into a grid, as it looks in this view. */
export const readPage = (view: Rect, options: ReadOptions = {}): Grid => {
  const page = document.documentElement;
  const width = Math.max(page.scrollWidth, view.width);
  const height = Math.max(page.scrollHeight, view.height);
  // Big pages get coarser cells, so the text canvas stays within what every browser allows.
  const cell = Math.max(
    CELL,
    Math.ceil(height / MAX_ROWS),
    Math.ceil(Math.sqrt((width * height) / MAX_CELLS)),
  );
  const grid = Grid.covering({ x: 0, y: 0, width, height }, cell);
  const scroll: Rect = { x: scrollX, y: scrollY, width: 0, height: 0 };

  const found = {
    elements: [] as Element[],
    roots: [] as (Document | ShadowRoot)[],
    covers: [] as Rect[],
  };
  const skipped = new Set<Element>();
  const styles = new Styles();
  collect(document, options.skip ?? (() => false), found, skipped, styles);

  for (const element of found.elements) {
    const style = styles.of(element);
    if (style.display === "contents") continue;
    const facts = boxFacts(element, style, scroll, styles);
    const clip = styles.clipOf(element);
    for (const shape of boxShapes(facts, view)) grid.paint(shape, clip);
  }

  const canvas = document.createElement("canvas");
  canvas.width = grid.columns;
  canvas.height = grid.rows;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (pen !== null && grid.columns > 0 && grid.rows > 0) {
    pen.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0);
    pen.fillStyle = "#000";
    pen.textBaseline = "alphabetic";
    for (const root of found.roots) paintText(pen, root, skipped, scroll, styles);
    const pixels = pen.getImageData(0, 0, grid.columns, grid.rows).data;
    for (let i = 0; i < grid.cells.length; i++) {
      if ((pixels[i * 4 + 3] ?? 0) > GLYPH_ALPHA) grid.cells[i] = 1;
    }
  }
  options.roots?.(found.roots);
  options.covers?.(found.covers);
  return grid;
};

/**
 * The page as a world source: walls at the page's sides, the floor at its bottom, and every
 * visible thing in between. Watches the page and reads it again after a change settles.
 */
export const pageSource = (options: ReadOptions = {}): WorldSource => {
  let grid: Grid | undefined;
  let world: World | undefined;
  let width = -1;
  let covers: readonly Rect[] = [];
  let seen: Rect = { x: 0, y: 0, width: 0, height: 0 };
  /** Watching for changes, when watched: told every shadow root the reading found. */
  let watchRoots: ((roots: readonly (Document | ShadowRoot)[]) => void) | undefined;

  const read = (view: Rect) => {
    grid = readPage(view, {
      ...options,
      roots: (roots) => {
        options.roots?.(roots);
        watchRoots?.(roots);
      },
      covers: (found) => {
        options.covers?.(found);
        covers = found;
      },
    });
    width = Math.round(view.width);
    const page = walled(grid, {
      left: 0,
      right: grid.columns * grid.cell,
      bottom: grid.rows * grid.cell,
    });
    world = uncovered(page, covers, () => seen);
  };

  return {
    world(view: Rect): World {
      seen = view;
      // Read again when the width changes, not the height: on phones the height changes as the
      // address bar shows and hides, while the layout stays the same.
      if (grid === undefined || world === undefined || Math.round(view.width) !== width) read(view);
      return world ?? EMPTY;
    },
    grid: () => grid,
    covers: () => covers,
    watch(changed) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let idle: number | undefined;
      let since: number | undefined;
      // The page is read when it is quiet, between frames, so a frame never waits for it.
      const now = () => {
        clearTimeout(timer);
        timer = undefined;
        since = undefined;
        read({ x: scrollX, y: scrollY, width: innerWidth, height: innerHeight });
        changed();
      };
      const later = () => {
        const at = performance.now();
        since ??= at;
        clearTimeout(timer);
        timer = setTimeout(
          () => {
            if (typeof requestIdleCallback !== "function") return now();
            if (idle !== undefined) cancelIdleCallback(idle);
            idle = requestIdleCallback(
              () => {
                idle = undefined;
                now();
              },
              { timeout: 300 },
            );
          },
          Math.max(0, Math.min(QUIET_MS, since + MOST_WAIT_MS - at)),
        );
      };
      const mutations = new MutationObserver(later);
      const watch = (root: Node) =>
        mutations.observe(root, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          // Only what can change how things look or where they are.
          attributeFilter: ["class", "style", "hidden", "open", "src", "width", "height"],
        });
      watch(document);
      watchRoots = (roots) => {
        for (const root of roots) if (root !== document) watch(root);
      };
      const sizes = new ResizeObserver(later);
      sizes.observe(document.documentElement);
      // A scroll inside the page (a carousel, a panel) moves what is in it; the page's own does not.
      const scrolled = (event: Event) => {
        if (event.target !== document && event.target !== document.documentElement) later();
      };
      addEventListener("scroll", scrolled, { capture: true, passive: true });
      void document.fonts?.ready.then(later);
      addEventListener("load", later);
      return () => {
        clearTimeout(timer);
        if (idle !== undefined) cancelIdleCallback(idle);
        watchRoots = undefined;
        mutations.disconnect();
        sizes.disconnect();
        removeEventListener("scroll", scrolled, { capture: true });
        removeEventListener("load", later);
      };
    },
  };
};
