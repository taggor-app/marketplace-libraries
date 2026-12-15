/**
 * The arithmetic of the icon marquee, pure: how the pills are dealt into two rows, how
 * often a row is repeated so the loop has no hole and how long one loop takes. No DOM (widths are
 * estimated from the text), so the tests read lists and numbers.
 */
import type { GlyphName } from "../../../shared/glyphs";

/** The glyphs given, in turn, to pills that name none. */
export const DEFAULT_GLYPHS: readonly GlyphName[] = [
  "bolt",
  "shield",
  "heart",
  "star",
  "globe",
  "lock",
  "chart",
  "clock",
  "leaf",
  "cart",
  "chat",
  "spark",
];

/** A pill: a word and its icon. */
export interface Pill {
  readonly label: string;
  readonly icon?: GlyphName | undefined;
  /** The address of a picture (a logo) shown in place of the icon. */
  readonly image?: string | undefined;
  /** An address the pill links to. */
  readonly link?: string | undefined;
}

/** A pill in a row; `copy` marks a repeat that only fills the loop (hidden from assistive tech). */
export interface RowPill extends Pill {
  readonly copy: boolean;
}

/** The width a row should at least have before it is doubled for the loop, in px. */
export const MIN_ROW_PX = 960;

/** The space between two pills, in px (the same value as the CSS gap). */
export const GAP_PX = 10;

/**
 * About how wide a pill is.
 *
 * @param label - The pill's word.
 * @returns The estimated width in px: the icon and the padding plus about 7.6 px per character.
 */
export const pillWidth = (label: string): number => 62 + Array.from(label).length * 7.6;

/**
 * Deals the pills into two rows, one to each in turn.
 *
 * @param pills - Every pill.
 * @returns The first row (pills at even places) and the second (odd places); a single pill goes to
 * both, so no row is empty.
 */
export const splitRows = (pills: readonly Pill[]): [Pill[], Pill[]] => {
  const first = pills.filter((_, at) => at % 2 === 0);
  const second = pills.filter((_, at) => at % 2 === 1);
  return [first, second.length === 0 ? first : second];
};

/**
 * A row long enough to loop: its pills repeated until the row is at least `minWidth` wide.
 *
 * @param pills - The pills of one row.
 * @param minWidth - The width to reach, in px.
 * @returns The pills, then whole repeats marked `copy` (at most 12 rounds); empty for no pill.
 */
export const filled = (pills: readonly Pill[], minWidth: number): RowPill[] => {
  if (pills.length === 0) return [];
  const width = rowWidth(pills);
  const rounds = Math.min(12, Math.max(1, Math.ceil(minWidth / width)));
  return Array.from({ length: rounds }, (_, round) =>
    pills.map((pill) => ({ ...pill, copy: round > 0 })),
  ).flat();
};

/**
 * About how wide a row of pills is, gaps included.
 *
 * @param pills - The pills of the row.
 * @returns The estimated width in px (at least 1).
 */
export const rowWidth = (pills: readonly Pill[]): number =>
  Math.max(
    1,
    pills.reduce((sum, pill) => sum + pillWidth(pill.label) + GAP_PX, 0),
  );

/**
 * How long one loop of a row takes.
 *
 * @param pills - The pills of the row as it is shown (repeats included).
 * @param speed - The `speed` prop, in px per second.
 * @returns Seconds, with one decimal, for the row to travel its own width (speed is held between
 * 5 and 400 px per second; 40 when it is not a number).
 */
export const loopSeconds = (pills: readonly Pill[], speed: number): number => {
  const pace = Number.isFinite(speed) ? Math.min(400, Math.max(5, speed)) : 40;
  return Math.round((rowWidth(pills) / pace) * 10) / 10;
};
