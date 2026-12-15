/**
 * Every coat a cat can have: its colors and the pattern they make. A coat is data, so a new one
 * is a line here; the component's `variant` prop lists these names.
 *
 * Patterns:
 * - `tabby`: stripes over the back, rings on the tail and an "M" on the forehead;
 * - `tuxedo`: a white bib, socks and muzzle on a dark coat;
 * - `calico`: patches of two colors on a white coat;
 * - `points`: a pale coat with a dark mask, ears, socks and tail;
 * - `solid`: one color all over.
 *
 * A coat can be dyed: given a color for its fur, and optionally one for its markings, `dyed` works out
 * the rest of it (shading, pale parts, outline, the inside of the ears) as tones of those, and
 * keeps its eyes and nose readable on the new fur.
 */
import { colorOf, contrast, hexOf, luminance, parseColor, toneOf, type Rgba } from "../core/color";

export type Pattern = "tabby" | "tuxedo" | "calico" | "points" | "solid";

export interface Coat {
  readonly name: string;
  /** One line about it, for the component's prop description. */
  readonly note: string;
  readonly pattern: Pattern;
  /** The main color, and a darker one for the far legs and the shading. */
  readonly fur: string;
  readonly shade: string;
  /** Stripes, patches or points, depending on the pattern. */
  readonly marks: string;
  /** A second color of patches (calico only). */
  readonly patches?: string;
  /** The white of the bib, socks and muzzle (tuxedo, calico), or a pale belly. */
  readonly white: string;
  readonly eyes: string;
  readonly nose: string;
  /** Inside the ears. */
  readonly ears: string;
  /** Its outline, on a dyed coat: a dark tone of its fur. Left out, the stage's ink. */
  readonly ink?: string;
  /** Its whiskers, on a dyed coat. Left out, they follow the pattern. */
  readonly whiskers?: string;
}

export const COATS: readonly Coat[] = [
  {
    name: "ginger",
    note: "an orange tabby",
    pattern: "tabby",
    fur: "#f4a259",
    shade: "#d98a43",
    marks: "#c9692a",
    white: "#ffe6c4",
    eyes: "#a8c43a",
    nose: "#f08a8a",
    ears: "#f7b7a3",
  },
  {
    name: "tuxedo",
    note: "black with a white bib and socks",
    pattern: "tuxedo",
    fur: "#2d2c36",
    shade: "#1f1e27",
    marks: "#2d2c36",
    white: "#f7f5f0",
    eyes: "#9ccc4a",
    nose: "#e88f9b",
    ears: "#8a6670",
  },
  {
    name: "calico",
    note: "white with orange and black patches",
    pattern: "calico",
    fur: "#fbf7ef",
    shade: "#e6dfd2",
    marks: "#ef9a45",
    patches: "#3b3535",
    white: "#fbf7ef",
    eyes: "#e2a626",
    nose: "#f2a0a6",
    ears: "#f6c0b8",
  },
  {
    name: "siamese",
    note: "cream with a dark mask, ears and tail",
    pattern: "points",
    fur: "#f3e6d0",
    shade: "#e0cfb3",
    marks: "#5a4537",
    white: "#faf2e4",
    eyes: "#58a8e8",
    nose: "#5a4537",
    ears: "#8f7362",
  },
  {
    name: "midnight",
    note: "all black with golden eyes",
    pattern: "solid",
    fur: "#26252e",
    shade: "#1a1921",
    marks: "#26252e",
    white: "#34333d",
    eyes: "#f2c84b",
    nose: "#4a4652",
    ears: "#4d4552",
  },
  {
    name: "silver",
    note: "a gray tabby",
    pattern: "tabby",
    fur: "#b9bdc7",
    shade: "#9ea3ae",
    marks: "#6b707d",
    white: "#e9ebef",
    eyes: "#7cc576",
    nose: "#e7a0a8",
    ears: "#e3b7bd",
  },
];

export const COAT_NAMES = COATS.map((coat) => coat.name);

/** The coat of that name; ginger for any other. */
export const coatOf = (name: string | undefined): Coat =>
  COATS.find((coat) => coat.name === name) ?? (COATS[0] as Coat);

/** Colors for a coat, as the page gave them: its fur, its markings, either or both. */
export interface Dye {
  readonly fur?: Rgba | undefined;
  readonly marks?: Rgba | undefined;
}

/** Eyes and noses a dyed coat may take when its own would not show on the new fur. */
const EYES = ["#f2c84b", "#9ccc4a", "#58a8e8", "#f4f1e8"] as const;
const NOSES = ["#f08a8a", "#5a3a44", "#fbd5d9"] as const;
/** The pink the inside of an ear leans towards. */
const EAR_PINK: Rgba = [242, 160, 166, 1];
/** The contrast (WCAG) eyes and a nose need against what is around them. */
const EYES_SHOW = 1.6;
const NOSE_SHOWS = 1.35;

const rgbOf = (color: string): Rgba => parseColor(color) ?? [0, 0, 0, 1];

/** A tone of a color: `light` added to its lightness, its chroma times `vivid`. */
const toned = (color: Rgba, light: number, vivid = 1): Rgba => {
  const tone = toneOf(color);
  return colorOf({ light: tone.light + light, chroma: tone.chroma * vivid, hue: tone.hue });
};

/**
 * A darker tone of a color; of one already dark, a lighter one (by more: a step up from near
 * black shows less than the same step down): either way it shows on it.
 */
const against = (color: Rgba, by: number, vivid = 1): Rgba =>
  toned(color, toneOf(color).light > by + 0.16 ? -by : by * 0.8 + 0.12, vivid);

/** A pale tone of a color: `share` of the way to white, with little of its chroma left. */
const pale = (color: Rgba, share: number, vivid: number): Rgba => {
  const tone = toneOf(color);
  return colorOf({
    light: tone.light + (0.97 - tone.light) * share,
    chroma: tone.chroma * vivid,
    hue: tone.hue,
  });
};

const halfway = (a: Rgba, b: Rgba): Rgba => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
  (a[2] + b[2]) / 2,
  1,
];

/** The coat's own color when it shows on `behind`, else whichever of the others shows best. */
const showing = (own: string, others: readonly string[], behind: Rgba, enough: number): string => {
  if (contrast(rgbOf(own), behind) >= enough) return own;
  let best = own;
  let most = 0;
  for (const other of [own, ...others]) {
    const shows = contrast(rgbOf(other), behind);
    if (shows > most) {
      most = shows;
      best = other;
    }
  }
  return best;
};

/**
 * A coat in the page's own colors. `fur` recolors the whole coat: its shading, its pale parts,
 * its outline and (unless `marks` is given) its markings are tones of it. `marks` recolors what
 * the pattern draws: a tabby's stripes, a tuxedo's bib and socks, a calico's patches, the points
 * of a siamese; a solid coat has none. With neither, the coat as it is.
 */
export const dyed = (coat: Coat, dye: Dye): Coat => {
  if (dye.fur === undefined && dye.marks === undefined) return coat;
  const { pattern } = coat;
  const crisp = pattern === "tuxedo" || pattern === "calico";
  const fur: Rgba =
    dye.fur === undefined ? rgbOf(coat.fur) : [dye.fur[0], dye.fur[1], dye.fur[2], 1];
  const given: Rgba | undefined =
    dye.marks === undefined ? undefined : [dye.marks[0], dye.marks[1], dye.marks[2], 1];

  let marks = rgbOf(coat.marks);
  let patches = coat.patches === undefined ? undefined : rgbOf(coat.patches);
  let white = rgbOf(coat.white);
  if (dye.fur !== undefined) {
    // A bib and socks are nearly white; a belly keeps more of the fur's color.
    white = pale(fur, pattern === "solid" ? 0.12 : crisp ? 0.9 : 0.72, crisp ? 0.2 : 0.4);
    if (pattern === "tabby") marks = against(fur, 0.17, 1.1);
    else if (pattern === "points") marks = against(fur, 0.42, 0.9);
    else if (pattern === "calico") {
      marks = against(fur, 0.2, 1.25);
      patches = against(fur, 0.48, 0.6);
    } else marks = fur;
  }
  if (given !== undefined) {
    if (pattern === "tuxedo") white = given;
    else if (pattern !== "solid") marks = given;
    if (pattern === "calico") patches = against(given, 0.28, 0.8);
  }

  const face = pattern === "points" ? marks : fur;
  const muzzle = pattern === "tabby" || pattern === "tuxedo" ? white : face;
  const drawn: Coat = {
    ...coat,
    marks: hexOf(marks),
    ...(patches === undefined ? {} : { patches: hexOf(patches) }),
    white: hexOf(white),
    eyes: showing(coat.eyes, EYES, face, EYES_SHOW),
    nose: showing(coat.nose, NOSES, muzzle, NOSE_SHOWS),
  };
  if (dye.fur === undefined) return drawn;

  // New fur brings its own shading, an outline in a dark tone of it, whiskers that show beside
  // it, and ears to match.
  const tone = toneOf(fur);
  const ink = hexOf(
    colorOf({
      light: Math.min(0.2, tone.light * 0.5),
      chroma: Math.min(tone.chroma, 0.045),
      hue: tone.hue,
    }),
  );
  return {
    ...drawn,
    fur: hexOf(fur),
    shade: hexOf(toned(fur, tone.light > 0.2 ? -0.07 : -0.035, 1.03)),
    ears: hexOf(halfway(pale(face, 0.35, 0.6), EAR_PINK)),
    ink,
    whiskers: luminance(fur) < 0.18 ? "#f2f2f2" : ink,
  };
};
