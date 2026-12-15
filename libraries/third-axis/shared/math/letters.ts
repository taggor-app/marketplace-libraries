/**
 * Solid letters: when the content is text alone, the letters themselves become the object. Their
 * depth is a stack of hard shadows behind the text, each a step further toward the side the view
 * shows and a shade darker, with soft ones last for the shadow on the floor. The text is still
 * the page's own text. Pure functions, no DOM.
 */
import type { TaMat3 } from "./pose";

/** The text of an object whose content is text alone. */
export interface TaLetters {
  /** Its font size, px: the mean over its characters when its runs differ. */
  readonly size: number;
  /** How many characters it holds. */
  readonly count: number;
  /** The color of its letters: red, green, blue, each 0..255. */
  readonly tone: { readonly r: number; readonly g: number; readonly b: number };
  /** Whether its letters are filled by a background clipped to the text, not by a color. */
  readonly clipped: boolean;
}

/** The smallest font size, px, and the most characters, of text that is given solid letters. */
export const TA_LETTERS_SIZE = 20;
export const TA_LETTERS_COUNT = 200;

/**
 * The deepest solid letters go when the object chooses their depth, px: about where a stack of
 * shadows still reads as one solid. A depth the page asks for is taken as it is.
 */
export const TA_LETTERS_DEPTH = 16;

/** The deepest any depth the page asks for goes, px: the most `thickness` takes. */
export const TA_MOST_DEPTH = 200;

/** The most shadows one stack holds: deeper letters take longer steps toward their far end. */
export const TA_MOST_LAYERS = 96;

/**
 * Whether a text is given solid letters: a heading or a short run, not a paragraph. Small text
 * turns to mud under a stack of shadows, and long text costs more to repaint than it gains.
 *
 * @param letters - The text.
 */
export const taSolidLetters = (letters: TaLetters): boolean =>
  letters.size >= TA_LETTERS_SIZE && letters.count <= TA_LETTERS_COUNT;

/**
 * How deep solid letters are, px.
 *
 * @param size - The font size, px.
 * @param thickness - The depth asked for, px; 0 chooses from the font size.
 */
export const taLettersDepth = (size: number, thickness: number): number => {
  // Asked for, a depth is honored; chosen here, it stays where the letters look natural.
  if (thickness > 0) return Math.min(TA_MOST_DEPTH, thickness);
  const most = Math.max(3, Math.min(TA_LETTERS_DEPTH, size * 0.3));
  return Math.round(Math.max(2, Math.min(most, size * 0.14)) * 2) / 2;
};

/**
 * Where the shadows of a stack lie between the letters and their far end, as shares of the way:
 * a px apart near the letters, where the eye would see a gap, two px apart further back, and
 * evenly spread when even that would take too many.
 *
 * @param extent - How far the far end is from the letters, px.
 */
export const taLayerShares = (extent: number): number[] => {
  if (extent <= 0) return [];
  const near = Math.min(extent, 24);
  const far = Math.max(0, extent - near);
  const count = Math.ceil(near) + Math.ceil(far / 2);
  if (count > TA_MOST_LAYERS) {
    return Array.from({ length: TA_MOST_LAYERS }, (_, index) => (index + 1) / TA_MOST_LAYERS);
  }
  const shares: number[] = [];
  for (let step = 1; step <= Math.ceil(near); step++) {
    shares.push(Math.min(near, step) / extent);
  }
  for (let step = 1; step <= Math.ceil(far / 2); step++) {
    shares.push(Math.min(extent, near + step * 2) / extent);
  }
  return shares;
};

/** One shadow of the stack: its offset and blur, px, and its color. */
export interface TaLetterLayer {
  readonly x: number;
  readonly y: number;
  readonly blur: number;
  readonly color: string;
}

const quarter = (value: number): number => Math.round(value * 4) / 4 + 0;

/**
 * The shadows that make letters solid, the nearest first.
 *
 * @param rotation - The pose's rotation: the stack leans toward the side the pose shows.
 * @param depth - How deep the letters are, px.
 * @param tone - The color of the letters.
 * @param shadow - How strong the shadow on the floor is; 0 casts none.
 * @param own - Whether the sides are shaded from each run's own color (`currentColor`) instead of
 *   from `tone`: for a `text-shadow`, which every run of the text inherits.
 */
export const taLetterLayers = (
  rotation: TaMat3,
  depth: number,
  tone: TaLetters["tone"],
  shadow: number,
  own = false,
  fall?: { readonly x: number; readonly y: number },
): TaLetterLayer[] =>
  // Where the back of the letters shows, in the plane of the text.
  taLetterStack(
    (-depth * rotation[2]) / Math.max(0.3, rotation[0]),
    (-depth * rotation[5]) / Math.max(0.3, rotation[4]),
    depth,
    tone,
    shadow,
    own,
    fall,
  );

/**
 * The same shadows, from where the back of the letters shows instead of from a rotation.
 *
 * @param dx - How far across the back of the letters shows, px.
 * @param dy - How far down the back of the letters shows, px.
 * @param depth - How deep the letters are, px.
 * @param tone - The color of the letters.
 * @param shadow - How strong the shadow on the floor is; 0 casts none.
 * @param own - Whether the sides are shaded from each run's own color.
 * @param fall - The way shadows fall across the text, away from the light: straight down when
 *   left out.
 */
export const taLetterStack = (
  dx: number,
  dy: number,
  depth: number,
  tone: TaLetters["tone"],
  shadow: number,
  own = false,
  fall: { readonly x: number; readonly y: number } = { x: 0, y: 1 },
): TaLetterLayer[] => {
  // Dark letters get lighter sides, or the sides could not be told from the face.
  const light = (tone.r * 0.299 + tone.g * 0.587 + tone.b * 0.114) / 255;
  const side = (share: number): string => {
    const kept = light < 0.22 ? 0.5 + 0.28 * share : 0.74 - 0.34 * share;
    // Each run of text shades its own color: a word in another color keeps sides of that color.
    if (own) {
      const percent = String(Math.round(kept * 100));
      return `color-mix(in srgb, currentColor ${percent}%, ${light < 0.22 ? "rgb(150 150 150)" : "black"})`;
    }
    const channel = (value: number): string =>
      String(Math.round(light < 0.22 ? value * kept + 150 * (1 - kept) : value * kept));
    return `rgb(${channel(tone.r)} ${channel(tone.g)} ${channel(tone.b)})`;
  };
  const layers: TaLetterLayer[] = [];
  for (const share of taLayerShares(Math.max(Math.abs(dx), Math.abs(dy)))) {
    layers.push({ x: quarter(dx * share), y: quarter(dy * share), blur: 0, color: side(share) });
  }
  if (shadow > 0) {
    const dark = (alpha: number): string =>
      `rgb(0 0 0 / ${String(Math.round(Math.min(0.8, alpha * shadow) * 100) / 100)})`;
    layers.push(
      { x: quarter(dx * 1.1 + fall.x), y: quarter(dy * 1.1 + fall.y), blur: 2, color: dark(0.3) },
      {
        x: quarter(dx * 1.5 + fall.x * depth * 0.5),
        y: quarter(dy * 1.5 + fall.y * depth * 0.5),
        blur: Math.round(4 + depth * 1.2),
        color: dark(0.26),
      },
    );
  }
  return layers;
};

/** The most filters one chain holds. */
const MOST_FILTERS = 32;

/** The layers as a `text-shadow`. */
export const taTextShadow = (layers: readonly TaLetterLayer[]): string =>
  layers.length === 0
    ? "none"
    : layers
        .map(
          (layer) =>
            `${String(layer.x)}px ${String(layer.y)}px ${String(layer.blur)}px ${layer.color}`,
        )
        .join(", ");

/**
 * The layers as a chain of `drop-shadow` filters, for letters filled by a clipped background: a
 * `text-shadow` would be painted over such letters, a filter falls behind them. Each filter
 * shadows what the ones before it drew, so each is given only its step from the one before.
 */
export const taDropShadows = (layers: readonly TaLetterLayer[]): string => {
  if (layers.length === 0) return "none";
  // A filter costs far more than a shadow: a deep stack keeps every few of its layers.
  const every = layers.filter((layer) => layer.blur === 0);
  const keep = Math.ceil(every.length / MOST_FILTERS);
  const hard = every.filter((_, index) => (every.length - 1 - index) % keep === 0);
  const soft = layers.filter((layer) => layer.blur > 0);
  const last = hard.at(-1) ?? { x: 0, y: 0 };
  const chain = hard.map((layer, index) => {
    const before = hard[index - 1] ?? { x: 0, y: 0 };
    return `drop-shadow(${String(layer.x - before.x)}px ${String(layer.y - before.y)}px 0 ${layer.color})`;
  });
  // The soft shadows fall from the whole solid: one, from its far end, is enough.
  const floor = soft.at(-1);
  if (floor !== undefined) {
    chain.push(
      `drop-shadow(${String(floor.x - last.x)}px ${String(floor.y - last.y)}px ${String(floor.blur)}px ${floor.color})`,
    );
  }
  return chain.join(" ");
};
