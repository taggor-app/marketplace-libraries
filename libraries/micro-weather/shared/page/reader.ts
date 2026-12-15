/**
 * Reads what the visitor sees (boxes, borders, images, the letters of the text) and paints the
 * solid parts into a grid, by the rules in `surfaces.ts`:
 *
 * - boxes and borders become shapes, rounded corners included, each side of a border on its own;
 * - letters are drawn with the page's own font into a canvas, so snow rests on the real shape of
 *   each glyph;
 * - images, video, canvas, inline SVG and boxes with a background image are solid boxes, and the
 *   large ones are also panes: glass that rain beads on;
 * - other components' open shadow roots are read too; the weather's own components and anything
 *   fixed or sticky to the screen are left out (they move with the view, not the page), and so is
 *   whatever is hidden or cut off by a clipping box;
 * - every box and every word is an anchor, and the relief made from the grid knows which anchor
 *   each rest belongs to, so what lies on the page can follow it to the next reading.
 */
import { luminance, parseColor, over, TRANSPARENT, WHITE, type Rgba } from "../core/color";
import type { Corners, Rect, Sides } from "../core/shapes";
import { Grid } from "./grid";
import { Relief, type Anchor } from "./relief";
import { boxShapes, textIsSolid, type BorderFacts, type BoxFacts } from "./surfaces";

/** Page pixels per grid cell. */
export const CELL = 2;
/** Canvas pixels the alpha of a glyph must reach for its cell to be solid. */
const GLYPH_ALPHA = 80;
/** The tallest grid a canvas can hold; taller pages get coarser cells. */
const MAX_ROWS = 16000;
/** The most cells (canvas pixels) a grid may have, well under browsers' canvas limits. */
const MAX_CELLS = 4_000_000;
/** The smallest picture that counts as a pane, px on each side. */
export const PANE_MIN = 48;

/** A picture on the page: glass for the rain. */
export interface Pane {
  readonly element: Element;
  /** Its border box in page pixels, cut to what clipping boxes let show. */
  readonly rect: Rect;
  readonly corners: Corners;
}

/** One reading of the page. */
export interface Reading {
  readonly grid: Grid;
  /** How long the page itself is, px: the grid may reach a few px past it, on whole cells. */
  readonly height: number;
  /** Where things rest and hang on the grid, and what each rest belongs to. */
  readonly relief: Relief;
  readonly panes: readonly Pane[];
  /**
   * Opaque layers fixed or stuck to the screen (a sticky header). They move against the page as
   * it scrolls, so where they are is asked of them when it is needed.
   */
  readonly covers: readonly Element[];
  /** Whether the page's own background is light: the weather picks its inks by it. */
  readonly light: boolean;
}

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

/** Colors already read: a page uses a handful of them over and over. */
const colors = new Map<string, Rgba>();

const color = (value: string): Rgba => {
  let parsed = colors.get(value);
  if (parsed === undefined) {
    parsed = parseColor(value) ?? TRANSPARENT;
    if (colors.size > 2000) colors.clear();
    colors.set(value, parsed);
  }
  return parsed;
};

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
        const own: Rect = {
          x: clipsX ? box.left + scrollX : -Infinity,
          y: clipsY ? box.top + scrollY : -Infinity,
          width: clipsX ? box.width : Infinity,
          height: clipsY ? box.height : Infinity,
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
const opaqueLayer = (element: Element, style: CSSStyleDeclaration, styles: Styles): boolean =>
  style.visibility === "visible" &&
  styles.opacity(element) >= 0.95 &&
  color(style.backgroundColor)[3] >= 0.95;

const radius = (value: string, size: number): number => {
  const first = value.split(" ")[0] ?? "0";
  return first.endsWith("%") ? (parseFloat(first) / 100) * size : parseFloat(first) || 0;
};

const border = (width: string, tint: string, style: string): BorderFacts => ({
  width: parseFloat(width) || 0,
  color: color(tint),
  drawn: style !== "none" && style !== "hidden",
});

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
  const borders: Sides<BorderFacts> = [
    border(style.borderTopWidth, style.borderTopColor, style.borderTopStyle),
    border(style.borderRightWidth, style.borderRightColor, style.borderRightStyle),
    border(style.borderBottomWidth, style.borderBottomColor, style.borderBottomStyle),
    border(style.borderLeftWidth, style.borderLeftColor, style.borderLeftStyle),
  ];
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
    picture: solidContent && element.localName !== "svg",
  };
};

export interface ReadOptions {
  /**
   * The relief of the reading before: where the page's solid shapes did not change, what was
   * measured on them then is kept.
   */
  readonly before?: Relief;
  /** Elements left out with everything inside them (the station leaves out its own components). */
  readonly skip?: (element: Element) => boolean;
  /** Told the document and the open shadow roots read, so they can be watched for changes. */
  readonly roots?: (roots: readonly (Document | ShadowRoot)[]) => void;
}

const collect = (
  root: Document | ShadowRoot,
  skip: (element: Element) => boolean,
  out: { elements: Element[]; roots: (Document | ShadowRoot)[]; covers: Element[] },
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
      if (opaqueLayer(element, style, styles)) out.covers.push(element);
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

/** How far past the bounds of a word's glyphs its anti-aliased edges may reach, px. */
const INK_MARGIN = 1;

/** A word drawn on the text canvas: its anchor and the page box its glyphs fall in. */
interface Word {
  readonly anchor: number;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const paintText = (
  pen: CanvasRenderingContext2D,
  root: Document | ShadowRoot,
  skipped: Set<Element>,
  scroll: Rect,
  styles: Styles,
  anchors: Anchor[],
  words: Word[],
) => {
  /** The ascent and descent of each font met, measured once. */
  const fonts = new Map<string, readonly [number, number]>();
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
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    pen.font = font;
    let metrics = fonts.get(font);
    if (metrics === undefined) {
      const measured = pen.measureText("Mg");
      metrics = [measured.fontBoundingBoxAscent, measured.fontBoundingBoxDescent];
      fonts.set(font, metrics);
    }
    const [ascent, descent] = metrics;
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
    const size = parseFloat(style.fontSize) || 0;
    const draw = (part: string, rect: DOMRect, at: number, first = true) => {
      const baseline = rect.top + (rect.height - (ascent + descent)) / 2 + ascent;
      const shown = cased(part, first);
      const x = rect.left + scroll.x;
      const y = rect.top + scroll.y;
      pen.fillText(shown, x, baseline + scroll.y);
      // The word claims the ink inside the bounds of its own glyphs, which reach past its box
      // in an italic or a swash. Its font box would reach further: under tight leading, into
      // the line below.
      const ink = pen.measureText(shown);
      words.push({
        anchor: anchors.length,
        left: x - ink.actualBoundingBoxLeft - INK_MARGIN,
        top: baseline + scroll.y - ink.actualBoundingBoxAscent - INK_MARGIN,
        right: x + ink.actualBoundingBoxRight + INK_MARGIN,
        bottom: baseline + scroll.y + ink.actualBoundingBoxDescent + INK_MARGIN,
      });
      anchors.push({
        key: text,
        part: at,
        x,
        y,
        width: rect.width,
        height: rect.height,
        font: size,
      });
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
        if (whole.width > 0 && visible(whole)) draw(word[0], whole, start);
        continue;
      }
      let index = start;
      for (const char of word[0]) {
        range.setStart(text, index);
        range.setEnd(text, index + char.length);
        const rect = range.getClientRects()[0];
        if (rect !== undefined && rect.width > 0 && visible(rect))
          draw(char, rect, index, index === start);
        index += char.length;
      }
    }
  }
};

/** The pane of an element, when it is a large enough picture that shows. */
export const paneOf = (element: Element, styles = new Styles()): Pane | undefined => {
  const style = styles.of(element);
  if (style.visibility !== "visible" || styles.opacity(element) < 0.5) return undefined;
  const box = element.getBoundingClientRect();
  let rect: Rect = {
    x: box.left + scrollX,
    y: box.top + scrollY,
    width: box.width,
    height: box.height,
  };
  const clip = styles.clipOf(element);
  if (clip !== undefined) rect = intersect(rect, clip);
  if (rect.width < PANE_MIN || rect.height < PANE_MIN) return undefined;
  const corners: Corners = [
    radius(style.borderTopLeftRadius, box.width),
    radius(style.borderTopRightRadius, box.width),
    radius(style.borderBottomRightRadius, box.width),
    radius(style.borderBottomLeftRadius, box.width),
  ];
  return { element, rect, corners };
};

/** Whether an element shows a picture: an image, a video, a canvas or a background image. */
const pictured = (element: Element, style: CSSStyleDeclaration): boolean =>
  (SOLID_CONTENT.has(element.localName) && element.localName !== "svg") ||
  /url\(/.test(style.backgroundImage);

/** Reads the whole page, as it looks in this view. */
export const readPage = (view: Rect, options: ReadOptions = {}): Reading => {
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
    covers: [] as Element[],
  };
  const skipped = new Set<Element>();
  const styles = new Styles();
  collect(document, options.skip ?? (() => false), found, skipped, styles);

  const anchors: Anchor[] = [];
  /** The anchor of every cell: an index into `anchors` plus one. */
  const plane = new Uint32Array(grid.cells.length);
  const panes: Pane[] = [];
  for (const element of found.elements) {
    const style = styles.of(element);
    if (style.display === "contents") continue;
    const facts = boxFacts(element, style, scroll, styles);
    const clip = styles.clipOf(element);
    const shapes = boxShapes(facts, view);
    if (shapes.length > 0) {
      anchors.push({ key: element, part: -1, ...facts.rect, font: 0 });
      for (const shape of shapes) grid.paint(shape, clip, plane, anchors.length);
    }
    if (pictured(element, style)) {
      const pane = paneOf(element, styles);
      if (pane !== undefined) panes.push(pane);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = grid.columns;
  canvas.height = grid.rows;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (pen !== null && grid.columns > 0 && grid.rows > 0) {
    pen.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0);
    pen.fillStyle = "#000";
    pen.textBaseline = "alphabetic";
    const words: Word[] = [];
    for (const root of found.roots) paintText(pen, root, skipped, scroll, styles, anchors, words);
    const pixels = pen.getImageData(0, 0, grid.columns, grid.rows).data;
    // Each word's glyphs: the ink inside its box that no box and no earlier word has taken.
    const { columns, rows, cells } = grid;
    for (const word of words) {
      const c0 = Math.max(0, Math.floor(word.left / cell));
      const c1 = Math.min(columns, Math.ceil(word.right / cell));
      const r0 = Math.max(0, Math.floor(word.top / cell));
      const r1 = Math.min(rows, Math.ceil(word.bottom / cell));
      for (let r = r0; r < r1; r++) {
        for (let i = r * columns + c0; i < r * columns + c1; i++) {
          if (cells[i] === 0 && pixels[i * 4 + 3]! > GLYPH_ALPHA) {
            cells[i] = 1;
            plane[i] = word.anchor + 1;
          }
        }
      }
    }
  }
  options.roots?.(found.roots);
  const body = document.body as Element | null;
  const light = luminance(body === null ? WHITE : styles.backdrop(body)) > 0.35;
  const relief = new Relief(grid, { anchors, plane }, options.before);
  return { grid, height, relief, panes, covers: found.covers, light };
};
