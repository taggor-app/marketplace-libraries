/**
 * The Monospace Manifesto design system: the tokens and base rules every component of the library
 * starts from, so the whole catalog reads as one page of well-set plain text.
 *
 * What it settles for every component:
 * - one monospace family, so the characters are the grid: gaps are whole characters (`ch`);
 * - one ink: the accent (`--mm-accent`) is the color of the text, the rules and the inverted
 *   blocks, and `--mm-on-accent` is the color written on an inverted block. Its default flips
 *   with the theme (`light-dark()`), so a page in dark mode gets a light ink;
 * - no background of its own: surfaces are tints of the ink, so a component sits on whatever the
 *   page has behind it; `theme="auto"` follows the page's `color-scheme`, `light` and `dark`
 *   force one;
 * - states said with shape and words, never with color alone: no green, no red;
 * - motion that moves in steps (a thumb jumps, a popup prints itself, text types itself in), and
 *   is off under `prefers-reduced-motion`: every animated state rests on its final value, and only
 *   the spinner keeps turning, slower.
 *
 * Public names start with `--mm-`; the tokens below (`--g-…`) are internal and may change.
 */
import { prop } from "@taggor/component";

import { css, cx } from "./css";
import type { ClassName } from "./css";

/** The values of the `theme` prop every Monospace Manifesto component declares. */
export const THEMES = ["auto", "light", "dark"] as const;

/** One of `THEMES`. */
export type ThemeName = (typeof THEMES)[number];

/** The `theme` prop, the same declaration in every manifest. */
export const THEME_PROP = prop.enum({
  values: [...THEMES],
  default: "auto",
  description: "Color theme: auto follows the page's color-scheme, light and dark force one.",
});

/** The public CSS variables of every Monospace Manifesto component (spread into `cssVars`). */
export const MM_CSS_VARS = {
  "--mm-accent": {
    type: "color",
    default: "light-dark(#111111, #ededed)",
    description: "The ink: text, rules, inverted blocks and focus.",
  },
  "--mm-on-accent": {
    type: "color",
    default: "light-dark(#fafafa, #111111)",
    description: "Text and glyphs written on an inverted block of ink.",
  },
  "--mm-radius": {
    type: "length",
    default: "3px",
    description: "Corner radius of every box; 0 for hard terminal corners.",
  },
} as const;

/** Resolves one of the public variables with its declared default (`cssVar` of the styles context). */
export type MmCssVar = (name: keyof typeof MM_CSS_VARS) => string;

/** How a component's element sits in the page's flow. */
export type HostDisplay = "block" | "inline-block" | "inline-flex";

/** The monospace stack: the system's own monospace first, then the common ones. */
const MONO =
  'ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code", Menlo, Consolas, "Liberation Mono", monospace';

/**
 * The base rules of the system, first in every component's `styles`.
 *
 * @param cssVar - The `cssVar` of the styles context: resolves a public variable with its default.
 * @param display - How the element sits in the flow. A `block` also isolates its layout
 * (`contain`); an inline one keeps its text baseline, so it can sit in a line of text.
 * @returns One text: the token block on `.mm`, the theme classes, the shared helpers (`.mm-num`,
 * `.mm-sr`) and the reduced-motion and forced-colors rules.
 */
export const baseStyles = (cssVar: MmCssVar, display: HostDisplay = "block"): string => css`
  :host {
    display: ${display};
    ${display === "block" ? "contain: layout style;" : "vertical-align: middle;"}
  }
  :host([hidden]) {
    display: none;
  }
  .mm {
    --mm-dir: 1;
    --g-a: ${cssVar("--mm-accent")};
    --g-on-a: ${cssVar("--mm-on-accent")};
    --g-r: ${cssVar("--mm-radius")};
    --g-r3: max(0px, calc(var(--g-r) - 1px));
    --g-ink: var(--g-a);
    --g-ink2: color-mix(in oklab, var(--g-ink) 64%, transparent);
    --g-ink3: color-mix(in oklab, var(--g-ink) 44%, transparent);
    --g-fill2: color-mix(in oklab, var(--g-ink) 11%, transparent);
    --g-line: color-mix(in oklab, var(--g-ink) 24%, transparent);
    --g-a-hover: color-mix(in oklab, var(--g-a) 16%, transparent);
    --g-bw: 1.5px;
    /* Motion: every change starts on the first frame, with no lag before it. A block, a thumb or
       the ink on it jumps half way at once and lands a frame later; text, a popup or a fill
       prints itself in a few quick lines. */
    --g-snap: 0.1s steps(2, jump-start);
    --g-type: 0.16s steps(4, jump-start);
    box-sizing: border-box;
    font-family: ${MONO};
    font-size: 14px;
    line-height: 1.55;
    font-weight: 400;
    color: var(--g-ink);
    -webkit-font-smoothing: antialiased;
    text-align: start;
    font-variant-ligatures: none;
  }
  .mm-light {
    color-scheme: light;
  }
  .mm-dark {
    color-scheme: dark;
  }
  .mm *,
  .mm *::before,
  .mm *::after {
    box-sizing: border-box;
  }
  .mm :focus-visible {
    outline: 2px dashed var(--g-ink);
    outline-offset: 3px;
  }
  .mm-num {
    font-variant-numeric: tabular-nums;
    font-feature-settings: "ss01", "cv11";
    letter-spacing: -0.02em;
    font-weight: 800;
  }
  /* Right-to-left text: what shifts along x multiplies by this, and so changes side. */
  .mm:dir(rtl) {
    --mm-dir: -1;
  }
  /* A disabled field: dimmed, and the pointer passes through it. */
  .mm-off {
    opacity: 0.55;
    pointer-events: none;
  }
  /* The unit next to a number; a component sets --g-unit to size it. */
  .mm-unit {
    font-size: var(--g-unit, 0.42em);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--g-ink2);
  }
  /* A link inside a title: it keeps the title's look and underlines under the pointer. */
  .mm-link {
    color: inherit;
    text-decoration: none;
    border-radius: var(--g-r3);
  }
  .mm-link:hover {
    text-decoration: underline;
  }
  .mm-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  /* Zero specificity, so any rule of a component wins. */
  :where(.mm) :where(button, a) {
    -webkit-tap-highlight-color: transparent;
  }
  @media (prefers-reduced-motion: reduce) {
    .mm *,
    .mm *::before,
    .mm *::after {
      animation: none !important;
      transition: none !important;
    }
  }
  @media (forced-colors: active) {
    .mm {
      --g-a: CanvasText;
      --g-on-a: Canvas;
      --g-line: CanvasText;
    }
  }
`;

/**
 * The class of a component's root element.
 *
 * @param theme - The `theme` prop.
 * @param extra - More classes of the component's own.
 * @returns `mm`, the theme class when one is forced, then `extra`.
 */
export const rootClass = (theme: ThemeName, ...extra: readonly ClassName[]): string =>
  cx("mm", theme !== "auto" && `mm-${theme}`, ...extra);
