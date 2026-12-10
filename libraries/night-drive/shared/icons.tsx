/**
 * The icon set of the library: one path table on a 16 by 16 grid, drawn with a round stroke, and
 * the two status marks (a spinner and a check that draws itself). Icons are decorative: the
 * element that holds one carries the accessible name.
 */
import { css, cx } from "./css";

/** The path of each icon, on a 16 by 16 grid. */
export const ICON_PATHS = {
  "arrow-right": "M3 8h10M9 4l4 4-4 4",
  "arrow-left": "M13 8H3M7 4 3 8l4 4",
  "chevron-right": "M6 3.5 10.5 8 6 12.5",
  "chevron-left": "M10 3.5 5.5 8l4.5 4.5",
  "chevron-down": "M3.5 6 8 10.5 12.5 6",
  plus: "M8 3v10M3 8h10",
  minus: "M3 8h10",
  close: "M4 4l8 8M12 4l-8 8",
  check: "M3.2 8.4l3.2 3.2 6.4-7",
  refresh: "M13.2 8a5.2 5.2 0 1 1-1.6-3.7M13.3 2.6v2.9h-2.9",
  spark: "M8 2.5v3M8 10.5v3M2.5 8h3M10.5 8h3M4.4 4.4l1.7 1.7M9.9 9.9l1.7 1.7",
  bag: "M3.5 5.5h9l-.7 7.5h-7.6zM5.8 5.5V4.7a2.2 2.2 0 0 1 4.4 0v.8",
  search: "M7.2 12a4.8 4.8 0 1 0 0-9.6 4.8 4.8 0 0 0 0 9.6zM10.7 10.7 13.6 13.6",
  clock: "M8 13.6A5.6 5.6 0 1 0 8 2.4a5.6 5.6 0 0 0 0 11.2zM8 5v3.2l2 1.3",
  play: "M5.5 3.6v8.8l7-4.4z",
  pause: "M5.5 3.5v9M10.5 3.5v9",
  more: "M3.4 8h.01M8 8h.01M12.6 8h.01",
  info: "M8 13.6A5.6 5.6 0 1 0 8 2.4a5.6 5.6 0 0 0 0 11.2zM8 7.4v3.4M8 5.2h.01",
  alert: "M8 2.6 14 13H2zM8 6.6v3M8 11.3h.01",
  menu: "M2.8 4.5h10.4M2.8 8h10.4M2.8 11.5h10.4",
  upload: "M8 10.5V3M5 5.8l3-3 3 3M3 10.5v2.3h10v-2.3",
  calendar: "M3 4.5h10V13H3zM3 7.2h10M5.6 2.8v2.6M10.4 2.8v2.6",
} as const;

/** The name of an icon of the set. */
export type IconName = keyof typeof ICON_PATHS;

/** Every icon name, for a prop's `values`. */
export const ICON_NAMES = Object.keys(ICON_PATHS) as IconName[];

/** The rules of `Icon`, `Spinner` and `DrawnCheck`; add once to a component that draws them. */
export const iconStyles = css`
  .nd-icon {
    display: block;
    width: 1em;
    height: 1em;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* An arrow or a chevron points the other way in right-to-left text. */
  .nd-icon.nd-turns:dir(rtl) {
    scale: -1 1;
  }
  .nd-spin {
    stroke-width: 2;
    stroke-dasharray: 30 100;
    transform-origin: 50% 50%;
    animation: nd-spin 0.8s linear infinite;
  }
  .nd-drawn {
    stroke-width: 2;
    stroke-dasharray: 20;
    stroke-dashoffset: 20;
    transition: stroke-dashoffset 0.45s 0.1s var(--g-out);
  }
  .nd-drawn.on {
    stroke-dashoffset: 0;
  }
  @keyframes nd-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .nd .nd-spin {
      animation: nd-spin 2.4s linear infinite !important;
    }
  }
`;

/**
 * One icon of the set, sized by the font size of where it sits (`1em`).
 *
 * @param props - `name`: the icon; `class`: more classes for the `<svg>`.
 * @returns The icon, hidden from assistive technology.
 */
export const Icon = ({ name, class: extra }: { name: IconName; class?: string }) => (
  <svg
    class={cx("nd-icon", /^(arrow|chevron)-(left|right)$/.test(name) && "nd-turns", extra)}
    viewBox="0 0 16 16"
    aria-hidden="true"
  >
    <path d={ICON_PATHS[name]} />
  </svg>
);

/**
 * A spinner: an arc that turns while something is in progress. It keeps turning, slower, under
 * reduced motion, because it is the only sign that work is going on.
 *
 * @returns The spinner, hidden from assistive technology (the caller announces the state).
 */
export const Spinner = () => (
  <svg class="nd-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle class="nd-spin" cx="12" cy="12" r="8" pathLength={100} />
  </svg>
);

/**
 * A check that draws itself when `on` turns true.
 *
 * @param props - `on`: whether the check is drawn.
 * @returns The check, hidden from assistive technology (the caller announces the state).
 */
export const DrawnCheck = ({ on }: { on: boolean }) => (
  <svg class="nd-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path class={on ? "nd-drawn on" : "nd-drawn"} d="M5.5 12.5l4.2 4.2 8.8-9.4" pathLength={20} />
  </svg>
);

/**
 * A check on a round disc, 18 by 18: the mark of a line that is included or done. The component
 * that draws it styles the `<svg>`, its `circle` and its `path` (whose length is 12).
 *
 * @returns The mark, hidden from assistive technology.
 */
export const CheckDisc = () => (
  <svg viewBox="0 0 18 18" aria-hidden="true">
    <circle cx="9" cy="9" r="9" />
    <path d="M5.2 9.4l2.5 2.5 5.1-5.6" pathLength={12} />
  </svg>
);
