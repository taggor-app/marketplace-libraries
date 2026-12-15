/**
 * Reads the content an object wraps: the element whose shape the body follows, the colors the
 * sides continue, and the boxes inside it that get a depth of their own. It only reads the page;
 * nothing in the content is ever changed.
 *
 * The content may be plain elements or other components: the walk follows slots and open shadow
 * roots, so a wrapped component's own button is found inside it.
 */
import { taLayers, taReadGradient } from "../math/gradient";
import type { TaLetters } from "../math/letters";
import { taResolveRadii, TA_SQUARE, type TaRadii } from "../math/outline";
import {
  TA_PAINT_ROOT,
  taComparePaint,
  taPaintOrder,
  taReadPolygon,
  type TaCover,
  type TaPaintOrder,
  type TaPaintScope,
} from "../math/stacking";
import { taCss, taOver, taReadColor, type TaRgba } from "./colors";

/** A box inside the object, px from the object's top-left corner, laid out flat. */
export interface TaBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radii: TaRadii;
}

/** What a box paints, for the small copy of the content's colors. */
export interface TaPaint extends TaBox {
  /** Its computed `background-color`. */
  readonly color: string;
  /** Its computed `background-image`. */
  readonly image: string;
  /** The picture it shows, when it is one. */
  readonly picture: HTMLImageElement | HTMLCanvasElement | undefined;
  /** Whether the picture is cropped to fill its box. */
  readonly cover: boolean;
}

/** The kinds of depth a box inside the content gets. */
export const TA_RELIEFS = ["raised", "sunken", "dome"] as const;
export type TaReliefKind = (typeof TA_RELIEFS)[number];

/** How a box is turned by its own transform: its light is laid out flat and turned the same way. */
export interface TaTurn {
  /** The computed `transform` and `transform-origin`. */
  readonly transform: string;
  readonly origin: string;
  /** The cosine and sine of the turn, and the turn itself in degrees. */
  readonly cos: number;
  readonly sin: number;
  readonly degrees: number;
}

/** A box with a depth of its own. */
export interface TaRelief extends TaBox {
  readonly kind: TaReliefKind;
  /** How far it stands out of the face, or sinks into it, px. */
  readonly lift: number;
  /** The `clip-path` that cuts its box to another outline, when it has one. */
  readonly cut: string | undefined;
  /** The box inside the content that clips it (an `overflow` other than visible), when one does. */
  readonly within: TaBox | undefined;
  /** The color of the side it shows when it stands out of a turned face; none without one. */
  readonly side: string | undefined;
  /** Its own turn in the plane of the face, when its own transform turns it. */
  readonly turn: TaTurn | undefined;
  /** What the content paints over it: its light is cut out under each of these. */
  readonly covers: readonly TaCover[];
}

/** What was read of the content. */
export interface TaSurvey {
  /** The box the body follows. */
  readonly shape: TaBox;
  /** What the shape itself paints. */
  readonly ground: TaPaint;
  /** What the boxes inside it paint, the ones painted first first. */
  readonly paints: readonly TaPaint[];
  /** The boxes with a depth of their own, the ones painted first first. */
  readonly reliefs: readonly TaRelief[];
  /** The opaque color behind the object. */
  readonly backdrop: TaRgba;
  /** The open shadow roots the content was read through. */
  readonly roots: readonly ShadowRoot[];
  /** The objects nested in the content, as what covers: none of this object's light falls on them. */
  readonly guests: readonly TaCover[];
  /** Its text, when the content is text alone: nothing in it paints a box. */
  readonly letters: TaLetters | undefined;
}

/** The least and the most an element may scale its own depth by, after its kind in the attribute. */
export const TA_RELIEF_LEAST = 0.25;
export const TA_RELIEF_MOST = 4;

/** The deepest a box stands out of the face when the page gives its depth as a length, px. */
export const TA_RELIEF_DEEPEST = 200;

/** The attribute that sets, or switches off, the depth of one element of the content. */
export const TA_RELIEF_ATTRIBUTE = "data-ta-relief";

/** Bounds on the walk, so a huge wrapped section costs no more than a card. */
const MOST_VISITED = 240;
const MOST_RELIEFS = 64;
const MOST_PAINTS = 48;
const DEEPEST = 9;
const MOST_COVERS = 8;

/** Whether an element forms a stacking context, apart from what its `z-index` decides. */
const formsContext = (style: CSSStyleDeclaration): boolean =>
  Number.parseFloat(style.opacity) < 1 ||
  style.transform !== "none" ||
  style.filter !== "none" ||
  style.isolation === "isolate" ||
  style.mixBlendMode !== "normal" ||
  (style.clipPath !== "none" && style.clipPath !== "") ||
  (style.perspective !== "none" && style.perspective !== "") ||
  (style.maskImage !== undefined && style.maskImage !== "none" && style.maskImage !== "") ||
  style.position === "fixed" ||
  style.position === "sticky" ||
  /transform|opacity|filter/.test(style.willChange) ||
  /paint|strict|content/.test(style.contain);

/** Whether an element's own transform turns or skews it: its box is then not its outline. */
const isTurned = (style: CSSStyleDeclaration): boolean => {
  if (style.transform.startsWith("matrix3d")) return true;
  const matrix = /^matrix\(([^,]+),([^,]+),([^,]+),/.exec(style.transform);
  return (
    matrix !== null && (Math.abs(Number(matrix[2])) > 0.01 || Math.abs(Number(matrix[3])) > 0.01)
  );
};

/** The turn of an element whose own transform turns it in the plane, without skewing it. */
const turnOf = (element: Element, style: CSSStyleDeclaration): TaTurn | undefined => {
  if (!(element instanceof HTMLElement)) return undefined;
  const matrix = /^matrix\(([^,]+),([^,]+),([^,]+),([^,]+),/.exec(style.transform);
  if (matrix === null) return undefined;
  const [a, b, c, d] = [matrix[1], matrix[2], matrix[3], matrix[4]].map(Number);
  if (a === undefined || b === undefined || c === undefined || d === undefined) return undefined;
  const scale = Math.hypot(a, b);
  // A turn and a scale only: the two axes stay at a right angle and of one length.
  if (scale < 0.01 || Math.abs(a - d) > 0.01 || Math.abs(b + c) > 0.01) return undefined;
  return {
    transform: style.transform,
    origin: style.transformOrigin,
    cos: a / scale,
    sin: b / scale,
    degrees: (Math.atan2(b, a) * 180) / Math.PI,
  };
};

/**
 * The box of a turned element as it is laid out before its turn: the box on screen has the same
 * middle, which the transform moved from where the layout put it.
 */
const flatBox = (
  element: Element,
  style: CSSStyleDeclaration,
  seen: TaBox,
  turn: TaTurn,
): TaBox => {
  if (!(element instanceof HTMLElement)) return seen;
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const matrix = /^matrix\(([^,]+),([^,]+),([^,]+),([^,]+),([^,]+),([^)]+)\)/.exec(turn.transform);
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = (matrix?.slice(1) ?? []).map(Number);
  const [ox = width / 2, oy = height / 2] = turn.origin.split(" ").map(Number.parseFloat);
  // Where the transform sends the middle of the box, from the box's own corner.
  const mx = width / 2 - ox;
  const my = height / 2 - oy;
  const sentX = ox + a * mx + c * my + e;
  const sentY = oy + b * mx + d * my + f;
  return {
    x: seen.x + seen.width / 2 - sentX,
    y: seen.y + seen.height / 2 - sentY,
    width,
    height,
    radii: radiiOf(element, style, width, height),
  };
};

/** The color of the side a raised box shows: a darker shade of its border or its background. */
const sideOf = (style: CSSStyleDeclaration): string | undefined => {
  const border =
    Number.parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== "none"
      ? taReadColor(style.borderTopColor)
      : undefined;
  const fill = taReadColor(style.backgroundColor);
  const tone = border !== undefined && border.a > 0.9 ? border : fill;
  if (tone === undefined || tone.a < 0.9) return undefined;
  return taCss({ r: tone.r * 0.58, g: tone.g * 0.58, b: tone.b * 0.58, a: 1 });
};

/** A box the content paints, and where in the paint order. */
interface Painted {
  readonly box: TaBox;
  readonly order: TaPaintOrder;
  /** What it covers of the lights under it; nothing when its outline cannot be told. */
  readonly cover: TaCover | undefined;
}

/** The part of a box inside another. */
const overlap = (a: TaBox, b: TaBox): TaBox | undefined => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return right - x < 0.5 || bottom - y < 0.5
    ? undefined
    : { x, y, width: right - x, height: bottom - y, radii: TA_SQUARE };
};

const PICTURES = new Set(["IMG", "CANVAS", "VIDEO"]);
const FIELDS = new Set(["TEXTAREA", "SELECT", "PROGRESS", "METER"]);
const GROOVES = new Set(["progressbar", "textbox", "searchbox", "combobox", "meter", "switch"]);
const BARE_INPUTS = new Set(["checkbox", "radio", "range", "color", "file", "image", "hidden"]);
const PUSH_INPUTS = new Set(["button", "submit", "reset"]);
const SKIPPED = new Set(["STYLE", "SCRIPT", "TEMPLATE", "LINK", "META", "TITLE", "BR", "WBR"]);

/** The elements drawn inside an element: through its slot or its open shadow root. */
const drawnIn = (element: Element): Element[] => {
  if (element instanceof HTMLSlotElement) {
    const assigned = element.assignedElements({ flatten: true });
    return assigned.length > 0 ? assigned : [...element.children];
  }
  return [...(element.shadowRoot ?? element).children].filter(
    (child) => !SKIPPED.has(child.tagName),
  );
};

/** The element a node is drawn inside: its slot, its parent, or its shadow root's host. */
const drawnInside = (node: Element): Element | null => {
  const root = node.getRootNode();
  const host = typeof ShadowRoot === "function" && root instanceof ShadowRoot ? root.host : null;
  return node.assignedSlot ?? node.parentElement ?? host;
};

const alphaOf = (css: string): number => taReadColor(css)?.a ?? 0;

/** Whether an element's background is clipped to its text. */
const clipsToText = (style: CSSStyleDeclaration): boolean =>
  style.backgroundClip.includes("text") ||
  (style.getPropertyValue("-webkit-background-clip") ?? "").includes("text");

/** Whether an element draws a box of its own: a background, a border or a picture. */
const paintsBox = (element: Element, style: CSSStyleDeclaration): boolean => {
  if (PICTURES.has(element.tagName)) return true;
  if (!(element instanceof HTMLElement)) return false;
  // A background clipped to the text fills the letters, not a box.
  if (
    !clipsToText(style) &&
    (alphaOf(style.backgroundColor) > 0.03 || style.backgroundImage !== "none")
  ) {
    return true;
  }
  return (
    Number.parseFloat(style.borderTopWidth) > 0 &&
    style.borderTopStyle !== "none" &&
    alphaOf(style.borderTopColor) > 0.1
  );
};

const radiiOf = (
  element: Element,
  style: CSSStyleDeclaration,
  width: number,
  height: number,
): TaRadii => {
  if (element.tagName === "circle" || element.tagName === "ellipse") {
    const half = Math.min(width, height) / 2;
    return [half, half, half, half];
  }
  return taResolveRadii(
    [
      style.borderTopLeftRadius,
      style.borderTopRightRadius,
      style.borderBottomRightRadius,
      style.borderBottomLeftRadius,
    ],
    width,
    height,
  );
};

/** The depth an element asks for itself, when it does. */
const askedOf = (
  element: Element,
): { kind: TaReliefKind | "flat"; strength: number; depth: number | undefined } | undefined => {
  const asked = /^(raised|sunken|dome|flat)(?:\s+(\d*\.?\d+)(px)?)?$/.exec(
    (element.getAttribute(TA_RELIEF_ATTRIBUTE) ?? "").trim(),
  );
  if (asked === null) return undefined;
  const number = asked[2] === undefined ? undefined : Number(asked[2]);
  const kind = asked[1] as TaReliefKind | "flat";
  // A length is the depth itself; a bare number scales the depth the box would be given.
  if (number !== undefined && asked[3] === "px") {
    return { kind, strength: 1, depth: Math.max(0.5, Math.min(TA_RELIEF_DEEPEST, number)) };
  }
  return {
    kind,
    strength: Math.max(TA_RELIEF_LEAST, Math.min(TA_RELIEF_MOST, number ?? 1) || 1),
    depth: undefined,
  };
};

/** Whether a box is a full circle. */
const isRound = (box: TaBox): boolean =>
  Math.abs(box.width - box.height) <= Math.max(1, box.width * 0.06) &&
  box.radii.every((radius) => radius >= Math.min(box.width, box.height) * 0.48);

/** How much of its wrapper a box must cover, and how many times the next largest, to lead it. */
const LEAD_SHARE = 0.25;
const LEAD_TIMES = 4;

/**
 * The one painted box that leads a wrapper which paints nothing: the largest of the painted
 * boxes nearest the wrapper, when it covers a good part of it and dwarfs every other.
 *
 * @param wrapper - The wrapper.
 * @param nested - The tag of an object inside the object, which reads its own content.
 */
const leadOf = (wrapper: Element, nested: string): Element | undefined => {
  const outer = wrapper.getBoundingClientRect();
  const found: { element: Element; area: number }[] = [];
  let visited = 0;
  const seek = (element: Element, depth: number): void => {
    for (const child of drawnIn(element)) {
      if (visited++ >= MOST_VISITED || depth > DEEPEST) return;
      if (child.tagName === nested) continue;
      const style = getComputedStyle(child);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = child.getBoundingClientRect();
      if (paintsBox(child, style) && rect.width >= 1 && rect.height >= 1) {
        found.push({ element: child, area: rect.width * rect.height });
      } else if (!(child instanceof SVGElement)) {
        seek(child, depth + 1);
      }
    }
  };
  seek(wrapper, 0);
  found.sort((a, b) => b.area - a.area);
  const [first, second] = found;
  if (first === undefined) return undefined;
  const leads =
    first.area >= outer.width * outer.height * LEAD_SHARE &&
    (second === undefined || first.area >= second.area * LEAD_TIMES);
  return leads ? first.element : undefined;
};

/** The opaque color behind an element: the backgrounds of what it stands on, laid over each other. */
const backdropOf = (host: Element): TaRgba => {
  const layers: TaRgba[] = [];
  for (let node = drawnInside(host); node !== null; node = drawnInside(node)) {
    const style = getComputedStyle(node);
    let color = taReadColor(style.backgroundColor);
    if ((color === undefined || color.a < 0.03) && style.backgroundImage !== "none") {
      // A gradient with no color under it: its first stop stands for it.
      const first = taLayers(style.backgroundImage)
        .map((layer) => taReadGradient(layer, 100, 100))
        .find((gradient) => gradient !== undefined);
      color = first === undefined ? color : taReadColor(first.stops[0]?.color ?? "");
    }
    if (color === undefined || color.a < 0.03) continue;
    layers.push(color);
    if (color.a > 0.98) break;
  }
  const dark =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-color-scheme: dark)").matches &&
    getComputedStyle(host.ownerDocument.documentElement).colorScheme.includes("dark");
  let under: TaRgba = dark ? { r: 18, g: 18, b: 18, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
  for (const layer of layers.reverse()) under = taOver(layer, under);
  return under;
};

/**
 * Reads the content of an object. The object's own transform must be off while this runs, so
 * every box is read as it is laid out.
 *
 * @param host - The component's element.
 * @param slot - The slot the content is assigned to.
 * @param object - The element that wraps the slot and takes the pose.
 */
/**
 * How the plane of a nested object lies in the plane of the object it stands on, when the page
 * turns it there (a `rotate()` on it or on a box around it): the cosine and sine of the turn, and
 * its scale.
 */
export interface TaPlane {
  readonly cos: number;
  readonly sin: number;
  readonly scale: number;
}

export const taSurvey = (
  host: HTMLElement,
  slot: HTMLSlotElement,
  object: HTMLElement,
  plane?: TaPlane,
): TaSurvey => {
  const frame = object.getBoundingClientRect();
  // Something above may scale the object: boxes are read on screen and brought back to its own px.
  const sx = object.offsetWidth > 0 && frame.width > 0 ? frame.width / object.offsetWidth : 1;
  const sy = object.offsetHeight > 0 && frame.height > 0 ? frame.height / object.offsetHeight : 1;
  const roots: ShadowRoot[] = [];
  const boxOf = (element: Element, style: CSSStyleDeclaration): TaBox => {
    const rect = element.getBoundingClientRect();
    if (plane !== undefined) {
      // The object's plane is turned on the page: a box on screen is no longer the box as laid
      // out. Its middle still is the middle, turned; its size is the one the layout gave it.
      const dx = (rect.left + rect.width / 2 - (frame.left + frame.width / 2)) / plane.scale;
      const dy = (rect.top + rect.height / 2 - (frame.top + frame.height / 2)) / plane.scale;
      const laid = element instanceof HTMLElement;
      const width = laid ? element.offsetWidth : rect.width / plane.scale;
      const height = laid ? element.offsetHeight : rect.height / plane.scale;
      return {
        x: object.offsetWidth / 2 + dx * plane.cos + dy * plane.sin - width / 2,
        y: object.offsetHeight / 2 - dx * plane.sin + dy * plane.cos - height / 2,
        width,
        height,
        radii: radiiOf(element, style, width, height),
      };
    }
    const width = rect.width / sx;
    const height = rect.height / sy;
    return {
      x: (rect.left - frame.left) / sx,
      y: (rect.top - frame.top) / sy,
      width,
      height,
      radii: radiiOf(element, style, width, height),
    };
  };
  const paintOf = (element: Element, style: CSSStyleDeclaration, box: TaBox): TaPaint => ({
    ...box,
    color: style.backgroundColor,
    image: style.backgroundImage,
    picture:
      (element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0) ||
      element instanceof HTMLCanvasElement
        ? element
        : undefined,
    cover: style.objectFit === "cover",
  });

  // The shape: the one element of the content, or the box that draws it when that element is
  // only a wrapper (a component's host, a layout box).
  const assigned = slot
    .assignedElements({ flatten: true })
    .filter((element) => element.getClientRects().length > 0);
  let shaped: Element | undefined = assigned.length === 1 ? assigned[0] : undefined;
  for (let depth = 0; shaped !== undefined && depth < DEEPEST; depth++) {
    if (paintsBox(shaped, getComputedStyle(shaped))) break;
    if (shaped.shadowRoot !== null) roots.push(shaped.shadowRoot);
    const inner = drawnIn(shaped).filter((element) => element.getClientRects().length > 0);
    const only = inner.length === 1 ? inner[0] : undefined;
    // A wrapper with text of its own, or several children, is the shape itself.
    const wraps =
      only !== undefined &&
      ![...(shaped.shadowRoot ?? shaped).childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
      );
    if (!wraps) break;
    shaped = only;
  }
  // A wrapper that paints nothing, around one box that clearly leads (a knob among its ticks and
  // its label): that box is the shape, and the rest lies around it on the page. Without it the
  // body would be a slab in the page's color under the whole wrapper.
  // The wrapper a leading box was taken from: what lies around that box is still content.
  let around: Element | undefined;
  if (shaped !== undefined && !paintsBox(shaped, getComputedStyle(shaped))) {
    const lead = leadOf(shaped, host.tagName);
    if (lead !== undefined) {
      around = shaped;
      shaped = lead;
    }
  }
  const whole: TaBox = {
    x: 0,
    y: 0,
    width: object.offsetWidth,
    height: object.offsetHeight,
    radii: TA_SQUARE,
  };
  const shapeStyle = shaped === undefined ? undefined : getComputedStyle(shaped);
  const shape =
    shaped === undefined || shapeStyle === undefined ? whole : boxOf(shaped, shapeStyle);
  const ground: TaPaint =
    shaped === undefined || shapeStyle === undefined
      ? { ...whole, color: "transparent", image: "none", picture: undefined, cover: false }
      : paintOf(shaped, shapeStyle, shape);

  // The text of the content: how much, how small, in what color.
  const text = { count: 0, size: 0, tone: undefined as TaRgba | undefined, clipped: false };
  const readText = (
    element: Element,
    style: CSSStyleDeclaration,
    nodes: Iterable<Node> = (element.shadowRoot ?? element).childNodes,
  ): void => {
    let count = 0;
    // Only what can be read counts: the white space between elements is no text.
    for (const node of nodes) {
      if (node.nodeType === Node.TEXT_NODE) count += (node.textContent ?? "").trim().length;
    }
    if (count === 0) return;
    // Its size is that of most of its characters: a small unit after a large number counts little.
    const size = Number.parseFloat(style.fontSize) || 16;
    text.size = (text.size * text.count + size * count) / (text.count + count);
    text.count += count;
    const clipped = clipsToText(style);
    text.clipped ||= clipped;
    if (text.tone !== undefined) return;
    const color = taReadColor(style.color);
    if (clipped) {
      // Letters filled by a gradient: its stops, mixed, stand for their color.
      const stops = taLayers(style.backgroundImage)
        .map((layer) => taReadGradient(layer, 100, 100))
        .find((gradient) => gradient !== undefined)
        ?.stops.map((stop) => taReadColor(stop.color))
        .filter((stop) => stop !== undefined);
      if (stops !== undefined && stops.length > 0) {
        text.tone = {
          r: stops.reduce((sum, stop) => sum + stop.r, 0) / stops.length,
          g: stops.reduce((sum, stop) => sum + stop.g, 0) / stops.length,
          b: stops.reduce((sum, stop) => sum + stop.b, 0) / stops.length,
          a: 1,
        };
        return;
      }
      text.tone = taReadColor(style.backgroundColor) ?? color;
      return;
    }
    text.tone = color;
  };
  const painted: { paint: TaPaint; order: TaPaintOrder }[] = [];
  const stacked: Painted[] = [];
  const raised: { relief: Omit<TaRelief, "covers">; order: TaPaintOrder; seen: TaBox }[] = [];
  const area = Math.max(1, shape.width * shape.height);
  let visited = 0;
  let nested = 0;
  const guests: TaCover[] = [];
  const walk = (
    element: Element,
    depth: number,
    inside: TaBox | undefined,
    within: TaBox | undefined,
    scope: TaPaintScope,
    spreads: boolean,
    askew: boolean,
  ): void => {
    if (visited >= MOST_VISITED || depth > DEEPEST) return;
    for (const child of drawnIn(element)) {
      if (visited >= MOST_VISITED) return;
      visited++;
      const style = getComputedStyle(child);
      if (style.display === "none" || Number.parseFloat(style.opacity) < 0.15) continue;
      // An object inside an object reads its own content. Here it only covers: no light of this
      // object falls on it.
      if (child.tagName === host.tagName) {
        const inner = child.firstElementChild;
        const outline = inner === null ? child : inner;
        const outlineStyle = getComputedStyle(outline);
        const box = boxOf(outline, outlineStyle);
        // Only an inner object with a face of its own covers: solid letters have none.
        const faced = paintsBox(outline, outlineStyle);
        if (faced && box.width >= 1 && box.height >= 1 && !askew && !isTurned(style)) {
          const order = taPaintOrder(scope, {
            positioned: true,
            z: undefined,
            context: true,
            index: visited,
          }).own;
          stacked.push({ box, order, cover: { ...box, polygon: undefined } });
          guests.push({ ...box, polygon: undefined });
          nested++;
        }
        continue;
      }
      if (child.shadowRoot !== null && roots.length < 16) roots.push(child.shadowRoot);
      const box = boxOf(child, style);
      const empty = box.width < 1 || box.height < 1;
      const hidden = style.visibility === "hidden";
      // The shape itself, met on the way through the wrapper around it: only what is in it counts.
      if (child === shaped) {
        walk(child, depth + 1, inside, within, scope, /flex|grid/.test(style.display), askew);
        continue;
      }
      if (!hidden) readText(child, style);
      // Where the browser paints it: what is painted later lies over it.
      const positioned = style.position !== "static" && style.position !== "";
      const z =
        style.zIndex !== "auto" && style.zIndex !== "" && (positioned || spreads)
          ? Number(style.zIndex) || 0
          : undefined;
      const placed = taPaintOrder(scope, {
        positioned,
        z,
        context: z !== undefined || formsContext(style),
        index: visited,
      });
      // Turned by its own transform or by that of a box around it: its box is not its outline.
      const turned = askew || isTurned(style);
      let parent = inside;
      if (!empty && !hidden) {
        const asked = askedOf(child);
        const paints = paintsBox(child, style);
        const cut = style.clipPath === "none" || style.clipPath === "" ? undefined : style.clipPath;
        if (paints) {
          if (painted.length < MOST_PAINTS) {
            painted.push({ paint: paintOf(child, style, box), order: placed.own });
          }
          // What shows of it: the part its clipping box lets through.
          const shown = within === undefined ? box : overlap(box, within);
          const polygon = cut === undefined ? undefined : taReadPolygon(cut, box.width, box.height);
          const outlined = !turned && (cut === undefined || polygon !== undefined);
          const whole =
            shown !== undefined && shown.width > box.width - 0.5 && shown.height > box.height - 0.5;
          stacked.push({
            box,
            order: placed.own,
            // A polygon keeps its whole outline; any other box covers with the part that shows.
            cover:
              !outlined || shown === undefined
                ? undefined
                : polygon === undefined
                  ? { ...shown, radii: whole ? box.radii : TA_SQUARE, polygon }
                  : { ...box, polygon },
          });
        }
        // A box turned by its own transform can still be given a depth by hand: its light is
        // laid over the box as it is before the turn, and turned with it.
        const turn = asked !== undefined && !askew ? turnOf(child, style) : undefined;
        const flat = turn === undefined ? box : flatBox(child, style, box, turn);
        const kind =
          asked !== undefined && (!turned || turn !== undefined)
            ? asked.kind
            : paints && !turned
              ? kindOf(child, style, box, inside)
              : undefined;
        if (kind !== undefined && kind !== "flat" && raised.length < MOST_RELIEFS) {
          const least = Math.min(flat.width, flat.height);
          const own =
            kind === "dome"
              ? Math.max(2, Math.min(10, least * 0.12))
              : kind === "sunken"
                ? Math.max(1.5, Math.min(4, least * 0.22))
                : Math.max(1.5, Math.min(9, 1.2 + least * 0.045));
          // The depth the page asks for is honored; the one chosen here is bounded above.
          const lift = asked?.depth ?? own * (asked?.strength ?? 1);
          const side = kind === "raised" ? sideOf(style) : undefined;
          const relief = { ...flat, kind, lift, cut, within, side, turn };
          raised.push({ relief, order: placed.own, seen: box });
          parent = relief;
        }
      }
      if (!(child instanceof SVGElement) || child.tagName === "svg" || child.tagName === "g") {
        // What a box clips of its content, it clips of the light over that content too.
        const clips =
          !empty && (style.overflowX !== "visible" || style.overflowY !== "visible") ? box : within;
        walk(
          child,
          depth + 1,
          parent,
          clips,
          placed.inside,
          /flex|grid/.test(style.display),
          turned,
        );
      }
    }
  };
  /** The depth an element gets by itself. */
  const kindOf = (
    element: Element,
    style: CSSStyleDeclaration,
    box: TaBox,
    inside: TaBox | undefined,
  ): TaReliefKind | "flat" => {
    const least = Math.min(box.width, box.height);
    if (least < 7) return "flat";
    // A box turned or skewed by its own transform, or cut by a mask or an outline kept elsewhere,
    // no longer has the outline its box gives.
    if (isTurned(style) || style.clipPath.startsWith("url(")) return "flat";
    if (style.maskImage !== undefined && style.maskImage !== "none" && style.maskImage !== "") {
      return "flat";
    }
    // What covers the face, or runs across it from edge to edge, is the face.
    if (box.width * box.height > area * 0.8) return "flat";
    const near = (a: number, b: number): boolean => Math.abs(a - b) < 1.5;
    const across = near(box.x, shape.x) && near(box.x + box.width, shape.x + shape.width);
    const down = near(box.y, shape.y) && near(box.y + box.height, shape.y + shape.height);
    if (across || down) return "flat";
    // What fills the box it stands in adds nothing to it.
    if (inside !== undefined && box.width > inside.width - 3 && box.height > inside.height - 3) {
      return "flat";
    }
    const tag = element.tagName;
    const native = style.appearance !== "none" && style.appearance !== "";
    if (element instanceof HTMLInputElement) {
      if (BARE_INPUTS.has(element.type)) return "flat";
      return PUSH_INPUTS.has(element.type) ? "raised" : "sunken";
    }
    if (FIELDS.has(tag)) return "sunken";
    if (native && tag !== "BUTTON") return "flat";
    if (GROOVES.has(element.getAttribute("role") ?? "")) return "sunken";
    const holds = [...element.children].some(
      (child) => child instanceof HTMLElement && paintsBox(child, getComputedStyle(child)),
    );
    // A long thin box that holds painted boxes is a track: a groove its fill and thumb sit in.
    if (holds && least <= 24 && Math.max(box.width, box.height) >= least * 4) return "sunken";
    if (
      isRound(box) &&
      element.childElementCount === 0 &&
      (element.textContent ?? "").trim() === ""
    ) {
      return "dome";
    }
    return "raised";
  };
  if (shaped !== undefined && shapeStyle !== undefined) readText(shaped, shapeStyle);
  if (shaped !== undefined) {
    if (shaped.shadowRoot !== null && !roots.includes(shaped.shadowRoot)) {
      roots.push(shaped.shadowRoot);
    }
    const spreads = /flex|grid/.test(getComputedStyle(shaped).display);
    walk(around ?? shaped, 0, undefined, undefined, TA_PAINT_ROOT, spreads, false);
  } else {
    // Text put straight in the tag, with no element around it, is the tag's own text.
    readText(host, getComputedStyle(host), slot.assignedNodes({ flatten: true }));
    // Several elements share the face: each is read as a box inside it.
    walk(slot, 0, undefined, undefined, TA_PAINT_ROOT, false, false);
  }
  // The lights are stacked as the content is painted, and each is cut out under what the content
  // paints over it: a thumb over a track's fill is not shaded by the fill's light.
  const byPaint = <T extends { order: TaPaintOrder }>(list: T[]): T[] =>
    list.sort((a, b) => taComparePaint(a.order, b.order));
  const reliefs: TaRelief[] = byPaint(raised).map(({ relief, order, seen }) => {
    // The light reaches a little past its box: its cast shadow.
    const reach = relief.kind === "sunken" ? 1 : relief.lift * 3 + 2;
    const lit: TaBox = {
      x: seen.x - reach,
      y: seen.y - reach,
      width: seen.width + reach * 2,
      height: seen.height + reach * 2,
      radii: TA_SQUARE,
    };
    const covers: TaCover[] = [];
    for (const other of stacked) {
      if (covers.length >= MOST_COVERS) break;
      if (other.cover === undefined || taComparePaint(other.order, order) <= 0) continue;
      if (overlap(lit, other.box) !== undefined) covers.push(other.cover);
    }
    // A box that lies outside the shape (a tick around a knob) is held by the whole object.
    const outside =
      seen.x < shape.x - 1 ||
      seen.y < shape.y - 1 ||
      seen.x + seen.width > shape.x + shape.width + 1 ||
      seen.y + seen.height > shape.y + shape.height + 1;
    return { ...relief, within: relief.within ?? (outside ? whole : undefined), covers };
  });
  const paints = byPaint(painted).map((entry) => entry.paint);
  // Text alone: nothing paints a box, not the shape, not anything in it.
  const bare =
    text.count > 0 &&
    text.tone !== undefined &&
    stacked.length === nested &&
    raised.length === 0 &&
    (shaped === undefined || shapeStyle === undefined || !paintsBox(shaped, shapeStyle));
  const letters: TaLetters | undefined =
    bare && text.tone !== undefined
      ? { size: text.size, count: text.count, tone: text.tone, clipped: text.clipped }
      : undefined;
  // In a turned plane the text's own box cannot be told from the screen: it keeps its element's.
  if (letters !== undefined && plane === undefined) {
    // The letters are the object: it stands where the text is, not in the box that holds the
    // text, which may run the whole width of the line.
    const nodes = slot.assignedNodes({ flatten: true });
    const first = nodes[0];
    const last = nodes.at(-1);
    const range = host.ownerDocument.createRange();
    if (shaped !== undefined) range.selectNodeContents(shaped);
    else if (first !== undefined && last !== undefined) {
      range.setStartBefore(first);
      range.setEndAfter(last);
    }
    const ink =
      typeof range.getBoundingClientRect === "function" ? range.getBoundingClientRect() : undefined;
    if (ink !== undefined && ink.width >= 1 && ink.height >= 1) {
      const around: TaBox = {
        x: (ink.left - frame.left) / sx,
        y: (ink.top - frame.top) / sy,
        width: ink.width / sx,
        height: ink.height / sy,
        radii: TA_SQUARE,
      };
      return {
        shape: around,
        ground,
        paints,
        reliefs,
        backdrop: backdropOf(host),
        roots,
        letters,
        guests,
      };
    }
  }
  return { shape, ground, paints, reliefs, backdrop: backdropOf(host), roots, letters, guests };
};
