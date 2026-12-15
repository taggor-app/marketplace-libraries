/**
 * The Combo Breaker Arcade design system: the tokens and base rules every component of the library
 * starts from, so the whole catalog reads as one family of arcade keys.
 *
 * What it settles for every component:
 * - a control is a key: a chunky rounded cap with a thick outline and a hard, flat edge under it
 *   (`--g-edge`, `--g-depth`) that a press travels through; nothing glows and nothing is blurred;
 * - no background of its own around the controls: a component sits on whatever the page has;
 * - light and dark from one token set (`light-dark()`): `theme="auto"` follows the `color-scheme`
 *   the page (or a parent component) passes down, `light` and `dark` force it;
 * - one accent (`--cb-accent`), its text color (`--cb-on-accent`) and one radius (`--cb-radius`),
 *   the public CSS variables; the four play colors (lime, tangerine, bubblegum, aqua) are rotated
 *   from the accent in OKLCH, with fixed colors where the browser lacks relative colors, so a site
 *   that sets one color gets a whole matching set;
 * - components show in their final state at once, with no entrance as they come into view;
 *   motion answers the visitor and is off under `prefers-reduced-motion`.
 *
 * Public names start with `--cb-`; the tokens below (`--g-…`) are internal and may change.
 */
import { prop } from "@taggor/component";

import { css, cx } from "./css";
import type { ClassName } from "./css";

/** The values of the `theme` prop every Combo Breaker Arcade component declares. */
export const THEMES = ["auto", "light", "dark"] as const;

/** One of `THEMES`. */
export type ThemeName = (typeof THEMES)[number];

/** The `theme` prop, the same declaration in every manifest. */
export const THEME_PROP = prop.enum({
  values: [...THEMES],
  default: "auto",
  description: "Color theme: auto follows the page's color-scheme, light and dark force one.",
});

/** The public CSS variables of every Combo Breaker Arcade component (spread into `cssVars`). */
export const CB_CSS_VARS = {
  "--cb-accent": {
    type: "color",
    default: "#5b45ff",
    description:
      "Accent color: the key color, fills and focus; the play colors are rotated from it.",
  },
  "--cb-on-accent": {
    type: "color",
    default: "#ffffff",
    description: "Text and icons drawn on top of the accent color.",
  },
  "--cb-radius": {
    type: "length",
    default: "16px",
    description:
      "Corner radius of the keys and large surfaces; smaller ones scale from it. Pills and round controls follow it too: 0 makes everything square.",
  },
} as const;

/** Resolves one of the public variables with its declared default (`cssVar` of the styles context). */
export type CbCssVar = (name: keyof typeof CB_CSS_VARS) => string;

/** How a component's element sits in the page's flow. */
export type HostDisplay = "block" | "inline-block" | "inline-flex";

/** A spring with one clear overshoot and a small rebound, for things that land (caps, thumbs). */
const SPRING =
  "linear(0, 0.012, 0.05 2.2%, 0.2 4.9%, 0.82 12.4%, 1.06 16%, 1.2 19.6%, 1.24 22%, 1.22 24.6%, 1.12 29.5%, 0.98 36.2%, 0.94 40%, 0.95 44.6%, 1.01 53%, 1.02 58%, 1 70%, 1)";

/** The fixed play colors, for browsers without relative colors. */
const PLAY = { lime: "#a6f23a", tang: "#ff9a3c", gum: "#ff5fa2", aqua: "#3fe3d4" } as const;

/**
 * The base rules of the system, first in every component's `styles`.
 *
 * @param cssVar - The `cssVar` of the styles context: resolves a public variable with its default.
 * @param display - How the element sits in the flow. A `block` also isolates its layout
 * (`contain`); an inline one keeps its text baseline, so it can sit in a line of text.
 * @returns One text: the token block on `.cb`, the theme classes, the shared helpers (`.cb-num`,
 * `.cb-sr`) and the reduced-motion and forced-colors rules.
 */
export const baseStyles = (cssVar: CbCssVar, display: HostDisplay = "block"): string => css`
  :host {
    display: ${display};
    ${display === "block" ? "contain: layout style;" : "vertical-align: middle;"}
  }
  :host([hidden]) {
    display: none;
  }
  .cb {
    --cb-dir: 1;
    --g-a: ${cssVar("--cb-accent")};
    --g-on-a: ${cssVar("--cb-on-accent")};
    --g-r: ${cssVar("--cb-radius")};
    --g-r2: calc(var(--g-r) * 0.75);
    --g-r3: calc(var(--g-r) * 0.5);
    /* Pills and round controls: fully round at the default radius, square at 0. */
    --g-pill: calc(var(--g-r) * 3);
    --g-ink: light-dark(#1d1641, #f3f0ff);
    --g-ink2: color-mix(in oklab, var(--g-ink) 68%, transparent);
    --g-ink3: color-mix(in oklab, var(--g-ink) 45%, transparent);
    --g-edge: light-dark(#1d1641, #5446bd);
    --g-bw: 2.5px;
    --g-depth: 4px;
    --g-cap: light-dark(#ffffff, #221c4d);
    --g-well: light-dark(#e9e5ff, #0e0b26);
    --g-fill: color-mix(in oklab, var(--g-ink) 6%, transparent);
    --g-fill2: color-mix(in oklab, var(--g-ink) 11%, transparent);
    --g-line: color-mix(in oklab, var(--g-ink) 16%, transparent);
    --g-raise: var(--g-cap);
    --g-a-edge: color-mix(in oklab, var(--g-a) 62%, #0a0620);
    --g-a-soft: color-mix(in oklab, var(--g-a) 18%, transparent);
    --g-a-glow: color-mix(in oklab, var(--g-a) 45%, transparent);
    --g-a-text: light-dark(
      color-mix(in oklab, var(--g-a) 80%, #000000),
      color-mix(in oklab, var(--g-a) 55%, #ffffff)
    );
    --g-a-hover: color-mix(in oklab, var(--g-a) 26%, transparent);
    --g-lime: ${PLAY.lime};
    --g-tang: ${PLAY.tang};
    --g-gum: ${PLAY.gum};
    --g-aqua: ${PLAY.aqua};
    --g-gold: #ffc21a;
    --g-on-play: #1d1641;
    --g-good: light-dark(#0f7f49, #7cf0a6);
    --g-bad: light-dark(#d81f45, #ff7a95);
    --g-warn: light-dark(#9a5200, #ffc56b);
    --g-glare: inset 0 3px 0 color-mix(in oklab, #ffffff 26%, transparent);
    --g-shadow: 0 var(--g-depth) 0 var(--g-edge);
    --g-spring: ${SPRING};
    --g-pop: cubic-bezier(0.3, 1.7, 0.5, 1);
    --g-out: cubic-bezier(0.22, 1, 0.36, 1);
    --g-round:
      ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", "Varela Round", system-ui,
      sans-serif;
    box-sizing: border-box;
    font-family:
      ui-sans-serif,
      system-ui,
      -apple-system,
      "Segoe UI",
      Roboto,
      "Helvetica Neue",
      sans-serif;
    font-size: 16px;
    line-height: 1.45;
    font-weight: 500;
    color: var(--g-ink);
    -webkit-font-smoothing: antialiased;
    text-align: start;
  }
  /* The play colors follow the accent where the browser can rotate a color. */
  @supports (color: oklch(from red l c h)) {
    .cb {
      --g-lime: oklch(from var(--g-a) 0.9 0.21 calc(h + 215));
      --g-tang: oklch(from var(--g-a) 0.79 0.17 calc(h + 125));
      --g-gum: oklch(from var(--g-a) 0.7 0.22 calc(h + 70));
      --g-aqua: oklch(from var(--g-a) 0.85 0.14 calc(h - 85));
    }
  }
  .cb-light {
    color-scheme: light;
  }
  .cb-dark {
    color-scheme: dark;
  }
  .cb *,
  .cb *::before,
  .cb *::after {
    box-sizing: border-box;
  }
  .cb :focus-visible {
    outline: 3px solid light-dark(var(--g-a-text), var(--g-lime));
    outline-offset: 3px;
  }
  .cb-num {
    font-family: var(--g-round);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.01em;
    font-weight: 800;
  }
  /* Right-to-left text: what shifts along x multiplies by this, and so changes side. */
  .cb:dir(rtl) {
    --cb-dir: -1;
  }
  /* A disabled field: dimmed, and the pointer passes through it. */
  .cb-off {
    opacity: 0.55;
    pointer-events: none;
  }
  /* The unit next to a number; a component sets --g-unit to size it. */
  .cb-unit {
    font-size: var(--g-unit, 0.42em);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--g-ink2);
  }
  /* A link inside a title: it keeps the title's look and underlines under the pointer. */
  .cb-link {
    color: inherit;
    text-decoration: none;
    border-radius: 4px;
  }
  .cb-link:hover {
    text-decoration: underline;
  }
  .cb-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  /* Zero specificity, so any rule of a component wins. */
  :where(.cb) :where(button, a) {
    -webkit-tap-highlight-color: transparent;
  }
  @media (prefers-reduced-motion: reduce) {
    .cb *,
    .cb *::before,
    .cb *::after {
      animation: none !important;
      transition: none !important;
    }
  }
  @media (forced-colors: active) {
    .cb {
      --g-a: Highlight;
      --g-on-a: HighlightText;
      --g-line: CanvasText;
      --g-edge: CanvasText;
    }
  }
`;

/**
 * The class of a component's root element.
 *
 * @param theme - The `theme` prop.
 * @param extra - More classes of the component's own.
 * @returns `cb`, the theme class when one is forced, then `extra`.
 */
export const rootClass = (theme: ThemeName, ...extra: readonly ClassName[]): string =>
  cx("cb", theme !== "auto" && `cb-${theme}`, ...extra);
