/**
 * The Frosted Ledger design system: the tokens and base rules every component of the library starts
 * from, so the whole catalog reads as one family.
 *
 * What it settles for every component:
 * - no background of its own: the controls are panes of frosted glass (`--g-pane`, blurred by
 *   `--g-frost`) with a hairline edge and a lit top, and the parts a hand presses are wells carved
 *   into them (`--g-well`); the glass is opaque enough for its text to read on any page;
 * - every edge that tells a control apart (a box, a track, a field) is `--g-edge`, at 3:1 or more
 *   against a light or a dark page;
 * - light and dark from one token set (`light-dark()`): `theme="auto"` follows the `color-scheme`
 *   the page (or an element around it) passes down, `light` and `dark` force it;
 * - one accent (`--fl-accent`) and one radius (`--fl-radius`), both public CSS variables;
 * - components show in their final state at once, with no entrance as they come into view;
 *   motion answers the visitor and is off under `prefers-reduced-motion` (every animated state
 *   rests on its final value).
 *
 * Public names start with `--fl-`; the tokens below (`--g-…`) are internal and may change.
 */
import { prop } from "@taggor/component";

import { css, cx } from "./css";
import type { ClassName } from "./css";

/** The values of the `theme` prop every Frosted Ledger component declares. */
export const THEMES = ["auto", "light", "dark"] as const;

/** One of `THEMES`. */
export type ThemeName = (typeof THEMES)[number];

/** The `theme` prop, the same declaration in every manifest. */
export const THEME_PROP = prop.enum({
  values: [...THEMES],
  default: "auto",
  description: "Color theme: auto follows the page's color-scheme, light and dark force one.",
});

/** The public CSS variables of every Frosted Ledger component (spread into `cssVars`). */
export const FL_CSS_VARS = {
  "--fl-accent": {
    type: "color",
    default: "#2952e3",
    description: "Accent color: fills, highlights and focus.",
  },
  "--fl-on-accent": {
    type: "color",
    default: "#ffffff",
    description: "Text and icons drawn on top of the accent color.",
  },
  "--fl-radius": {
    type: "length",
    default: "14px",
    description:
      "Corner radius of the large surfaces; the controls scale from it. Pills and round controls follow it too: 0 makes everything square.",
  },
} as const;

/**
 * Resolves one of the public variables with its declared default (`cssVar` of the styles context).
 */
export type FlCssVar = (name: keyof typeof FL_CSS_VARS) => string;

/** How a component's element sits in the page's flow. */
export type HostDisplay = "block" | "inline-block" | "inline-flex";

/** A short, exact settle with a hint of overshoot, for things that land (thumbs, panes, marks). */
const SPRING = "cubic-bezier(0.32, 1.28, 0.6, 1)";

/**
 * The base rules of the system, first in every component's `styles`.
 *
 * @param cssVar - The `cssVar` of the styles context: resolves a public variable with its default.
 * @param display - How the element sits in the flow. A `block` also isolates its layout
 * (`contain`); an inline one keeps its text baseline, so it can sit in a line of text.
 * @returns One text: the token block on `.fl`, the theme classes, the shared helpers (`.fl-num`,
 * `.fl-sr`) and the reduced-motion and forced-colors rules.
 */
export const baseStyles = (cssVar: FlCssVar, display: HostDisplay = "block"): string => css`
  :host {
    display: ${display};
    ${display === "block" ? "contain: layout style;" : "vertical-align: middle;"}
  }
  :host([hidden]) {
    display: none;
  }
  .fl {
    --fl-dir: 1;
    --g-a: ${cssVar("--fl-accent")};
    --g-on-a: ${cssVar("--fl-on-accent")};
    --g-r: ${cssVar("--fl-radius")};
    --g-r2: calc(var(--g-r) * 0.72);
    --g-r3: calc(var(--g-r) * 0.5);
    /* Pills and round controls: fully round at the default radius, square at 0. */
    --g-pill: calc(var(--g-r) * 3);
    --g-ink: light-dark(#121a2b, #eef2fa);
    --g-ink2: light-dark(#465166, #b0b9ca);
    --g-ink3: light-dark(#667186, #8792a6);
    --g-fill: color-mix(in oklab, var(--g-ink) 6%, transparent);
    --g-fill2: color-mix(in oklab, var(--g-ink) 11%, transparent);
    --g-line: color-mix(in oklab, var(--g-ink) 14%, transparent);
    /* The edge of a control: 3:1 or more against a white, a pale or a near-black page. */
    --g-edge: light-dark(#6e788a, #7b869b);
    /* Frosted glass: the pane, its hairline, its lit top edge and the blur behind it. */
    --g-pane: light-dark(rgb(255 255 255 / 0.76), rgb(27 36 56 / 0.76));
    --g-pane-hi: light-dark(rgb(255 255 255 / 0.9), rgb(36 47 72 / 0.9));
    --g-hair: light-dark(rgb(18 30 60 / 0.14), rgb(255 255 255 / 0.13));
    --g-glare: inset 0 1px 0 light-dark(rgb(255 255 255 / 0.95), rgb(255 255 255 / 0.12));
    --g-frost: blur(16px) saturate(160%);
    /* A well carved into the glass: what a hand presses (fields, tracks). */
    --g-well: light-dark(rgb(228 233 242 / 0.8), rgb(6 10 20 / 0.5));
    --g-well-in: inset 0 1px 2.5px light-dark(rgb(20 40 90 / 0.2), rgb(0 0 0 / 0.6));
    /* The solid bead of a thumb or a knob. */
    --g-raise: light-dark(#ffffff, #e6ebf5);
    --g-a-soft: color-mix(in oklab, var(--g-a) 14%, transparent);
    --g-a-glow: color-mix(in oklab, var(--g-a) 40%, transparent);
    --g-a-text: light-dark(
      color-mix(in oklab, var(--g-a) 88%, #000000),
      color-mix(in oklab, var(--g-a) 55%, #ffffff)
    );
    --g-good: light-dark(#0a7a52, #4fd69c);
    --g-bad: light-dark(#c42b2b, #ff8a80);
    --g-warn: light-dark(#a35f00, #ffc261);
    --g-a-hover: color-mix(in oklab, var(--g-a) 22%, transparent);
    --g-shadow:
      0 1px 1px light-dark(rgb(20 40 90 / 0.08), rgb(0 0 0 / 0.4)),
      0 10px 24px -10px light-dark(rgb(20 40 90 / 0.3), rgb(0 0 0 / 0.65));
    /* A pane of glass in one line: its edge, its lit top and its cast shadow. */
    --g-pane-shadow: var(--g-glare), 0 0 0 1px var(--g-hair), var(--g-shadow);
    /* A key pressed into the glass. */
    --g-press: var(--g-well-in), 0 0 0 1px var(--g-hair);
    --g-spring: ${SPRING};
    --g-out: cubic-bezier(0.22, 1, 0.36, 1);
    box-sizing: border-box;
    font-family:
      "SF Pro Text",
      ui-sans-serif,
      system-ui,
      -apple-system,
      "Segoe UI",
      Roboto,
      "Helvetica Neue",
      sans-serif;
    font-size: 16px;
    line-height: 1.45;
    font-weight: 450;
    color: var(--g-ink);
    -webkit-font-smoothing: antialiased;
    text-align: start;
  }
  .fl-light {
    color-scheme: light;
  }
  .fl-dark {
    color-scheme: dark;
  }
  .fl *,
  .fl *::before,
  .fl *::after {
    box-sizing: border-box;
  }
  .fl :focus-visible {
    outline: 2px solid var(--g-a-text);
    outline-offset: 3px;
  }
  .fl-num {
    font-variant-numeric: tabular-nums;
    font-feature-settings: "ss01", "cv11";
    letter-spacing: -0.04em;
    font-weight: 620;
  }
  /* Right-to-left text: what shifts along x multiplies by this, and so changes side. */
  .fl:dir(rtl) {
    --fl-dir: -1;
  }
  /* A disabled field: dimmed, and the pointer passes through it. */
  .fl-off {
    opacity: 0.55;
    pointer-events: none;
  }
  /* The unit next to a number; a component sets --g-unit to size it. */
  .fl-unit {
    font-size: var(--g-unit, 0.42em);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--g-ink2);
  }
  /* A link inside a title: it keeps the title's look and underlines under the pointer. */
  .fl-link {
    color: inherit;
    text-decoration: none;
    border-radius: 4px;
  }
  .fl-link:hover {
    text-decoration: underline;
  }
  .fl-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  /* A pane of frosted glass: a raised control (a button, a chip, a thumb's track). The transparent
     outline shows as a real edge under forced colors, where shadows are dropped. */
  .fl-glass {
    background-color: var(--g-pane);
    -webkit-backdrop-filter: var(--g-frost);
    backdrop-filter: var(--g-frost);
    box-shadow: var(--g-pane-shadow);
    outline: 1px solid transparent;
    outline-offset: -1px;
  }
  /* A well carved into the glass, with the control's 3:1 edge: a field, a track, a box. */
  .fl-well {
    background-color: var(--g-well);
    -webkit-backdrop-filter: var(--g-frost);
    backdrop-filter: var(--g-frost);
    box-shadow:
      var(--g-well-in),
      inset 0 0 0 1px var(--g-edge);
    outline: 1px solid transparent;
    outline-offset: -1px;
  }
  /* Zero specificity, so any rule of a component wins. */
  :where(.fl) :where(button, a) {
    -webkit-tap-highlight-color: transparent;
  }
  @media (prefers-reduced-motion: reduce) {
    .fl *,
    .fl *::before,
    .fl *::after {
      animation: none !important;
      transition: none !important;
    }
  }
  @media (forced-colors: active) {
    .fl {
      --g-a: Highlight;
      --g-on-a: HighlightText;
      --g-line: CanvasText;
      --g-edge: CanvasText;
      --g-hair: CanvasText;
    }
  }
`;

/**
 * The class of a component's root element.
 *
 * @param theme - The `theme` prop.
 * @param extra - More classes of the component's own.
 * @returns `fl`, the theme class when one is forced, then `extra`.
 */
export const rootClass = (theme: ThemeName, ...extra: readonly ClassName[]): string =>
  cx("fl", theme !== "auto" && `fl-${theme}`, ...extra);
