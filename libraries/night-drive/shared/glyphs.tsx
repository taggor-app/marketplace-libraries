/**
 * Glyphs: small pictures of things a site talks about (a form, a chart, a cart, a shield), for
 * the components that show a list of them. Like the icons, they sit on a 16 by 16 grid and are
 * drawn with a round stroke; generic shapes only, never a brand. Each component styles the
 * `<svg>` it gets (size, stroke, color).
 */

/** The path of each glyph, on a 16 by 16 grid. */
export const GLYPH_PATHS = {
  dot: "M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  form: "M3 3.5h10v9H3zM5.5 6.5h5M5.5 9.5h3",
  chart: "M3 13V8.5M6.5 13V5M10 13V9.5M13.5 13V3",
  card: "M2 4.5h12v8H2zM2 7.5h12M4.5 10.5H7",
  mail: "M2 4h12v9H2zM2.5 4.5 8 9l5.5-4.5",
  calendar: "M2.5 4h11v9.5h-11zM2.5 7h11M5.5 2.5v3M10.5 2.5v3",
  chat: "M2.5 3.5h11V11H7l-3 2.5V11H2.5z",
  search: "M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM10.3 10.3l3.2 3.2",
  cart: "M2 3h2l1.6 7h6.2l1.7-4.5H4.6M6.2 13h.01M11.2 13h.01",
  bell: "M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3zM6.8 14h2.4",
  pin: "M8 14s4.5-4 4.5-7.5a4.5 4.5 0 0 0-9 0C3.5 10 8 14 8 14zM8 8.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z",
  star: "M8 2.2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.4l-3.6 1.9.7-4-2.9-2.8 4-.6z",
  user: "M8 8a2.8 2.8 0 1 0 0-5.6A2.8 2.8 0 0 0 8 8zM2.8 13.5a5.2 5.2 0 0 1 10.4 0",
  box: "M2.5 5 8 2.5 13.5 5v6L8 13.5 2.5 11zM2.5 5 8 7.5 13.5 5M8 7.5v6",
  bolt: "M9 1.8 3.6 9h4l-.6 5.2L12.4 7h-4z",
  shield: "M8 1.8l5 1.9v3.8c0 3.2-2.1 5.5-5 6.7-2.9-1.2-5-3.5-5-6.7V3.7zM5.8 8l1.6 1.6 2.9-3.1",
  heart: "M8 13.3S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.9a2.9 2.9 0 0 1 5.5 1.3C13.5 10 8 13.3 8 13.3z",
  globe: "M2 8a6 6 0 1 0 12 0A6 6 0 0 0 2 8zM2 8h12M8 2c2.2 2 2.2 10 0 12M8 2c-2.2 2-2.2 10 0 12",
  lock: "M4 7.5h8v5.7H4zM5.5 7.5V5.3a2.5 2.5 0 0 1 5 0v2.2",
  clock: "M2 8a6 6 0 1 0 12 0A6 6 0 0 0 2 8zM8 4.8V8l2.2 1.4",
  leaf: "M3 13c0-6 4-9.5 10-10 .3 6-3 10-8.5 10M3 13c1.5-3 3.5-5 6-6.5",
  spark: "M8 2v3M8 11v3M2 8h3M11 8h3M4 4l1.8 1.8M10.2 10.2 12 12",
} as const;

/** The name of a glyph. */
export type GlyphName = keyof typeof GLYPH_PATHS;

/** Every glyph name, for a prop's `values`. */
export const GLYPH_NAMES = Object.keys(GLYPH_PATHS) as [GlyphName, ...GlyphName[]];

/**
 * One glyph, decorative: hidden from assistive technology, because the word next to it says it.
 *
 * @param props - `name`: which glyph.
 * @returns The `<svg>`, unstyled: the component that draws it sets its size and stroke.
 */
export const Glyph = ({ name }: { name: GlyphName }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d={GLYPH_PATHS[name]} />
  </svg>
);
