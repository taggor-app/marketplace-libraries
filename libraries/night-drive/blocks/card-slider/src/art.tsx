/**
 * The pictures of the card slider: abstract scenes drawn in SVG in code, colored from
 * one hue (the `--h` variable of the card, set from the `hue` field). No file, no photo.
 */

/** The scenes; a card takes one by its place in the list. */
export const ART_KINDS = ["orbs", "waves", "rings"] as const;

/** One of `ART_KINDS`. */
export type ArtKind = (typeof ART_KINDS)[number];

/**
 * The scene of the card at a place in the list.
 *
 * @param at - The card's index.
 * @returns The scenes in turn (a negative or fractional index is read as its whole absolute value).
 */
export const artKind = (at: number): ArtKind =>
  ART_KINDS[Math.abs(Math.trunc(at)) % ART_KINDS.length] ?? "orbs";

/**
 * The picture of a card, decorative (hidden from assistive technology).
 *
 * @param props - `kind`: the scene to draw.
 * @returns An SVG on a 240 by 180 grid; its colors come from the classes `c0` to `c3`.
 */
export const Art = ({ kind }: { kind: ArtKind }) => (
  <svg viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect class="c0" width="240" height="180" />
    {kind === "orbs" ? (
      <g class="drift">
        <circle class="c3" cx="78" cy="96" r="62" />
        <circle class="c1" cx="150" cy="78" r="48" />
        <circle class="c2" cx="176" cy="126" r="30" />
        <circle class="c3" cx="204" cy="40" r="12" />
      </g>
    ) : kind === "waves" ? (
      <g class="drift">
        <circle class="c2" cx="180" cy="52" r="24" />
        <path class="c3" d="M-20 96C30 66 74 70 120 92S214 112 260 76V200H-20Z" />
        <path class="c1" d="M-20 124C36 98 86 108 134 124S222 132 260 108V200H-20Z" />
        <path class="c2" d="M-20 154C44 134 96 142 150 154S228 158 260 144V200H-20Z" />
      </g>
    ) : (
      <g class="drift">
        <circle class="c3" cx="120" cy="180" r="130" />
        <circle class="c1" cx="120" cy="180" r="96" />
        <circle class="c2" cx="120" cy="180" r="62" />
        <circle class="c0" cx="120" cy="180" r="30" />
        <circle class="c2" cx="46" cy="40" r="10" />
      </g>
    )}
  </svg>
);
