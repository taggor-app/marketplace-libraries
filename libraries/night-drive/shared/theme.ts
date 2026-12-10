/**
 * The Night Drive design system: the tokens and base rules every component of the library starts
 * from, so the whole catalog reads as one family.
 *
 * What it settles for every component:
 * - no background of its own: surfaces are translucent tints of the ink color, so a component sits
 *   on whatever the page has behind it;
 * - light and dark from one token set (`light-dark()`): `theme="auto"` follows the `color-scheme`
 *   the page (or a parent component) passes down, `light` and `dark` force it;
 * - one accent (`--nd-accent`) and one radius (`--nd-radius`), both public CSS variables;
 * - one entrance: `.nd-rise` on an element makes it rise into place on first sight; `--nd-i`
 *   staggers it (a parent sets it on a child too), `--nd-delay` and `--nd-rise` tune it;
 * - motion that plays once on first sight and is off under `prefers-reduced-motion` (every
 *   animated state rests on its final value).
 *
 * Public names start with `--nd-`; the tokens below (`--g-…`) are internal and may change.
 */
import { prop } from "@taggor/component";

import { css, cx } from "./css";
import type { ClassName } from "./css";

/** The values of the `theme` prop every Night Drive component declares. */
export const THEMES = ["auto", "light", "dark"] as const;

/** One of `THEMES`. */
export type ThemeName = (typeof THEMES)[number];

/** The `theme` prop, the same declaration in every manifest. */
export const THEME_PROP = prop.enum({
  values: [...THEMES],
  default: "auto",
  description: "Color theme: auto follows the page's color-scheme, light and dark force one.",
});

/** The public CSS variables of every Night Drive component (spread into `cssVars`). */
export const ND_CSS_VARS = {
  "--nd-accent": {
    type: "color",
    default: "#ff6a1f",
    description: "Accent color: fills, highlights and focus.",
  },
  "--nd-on-accent": {
    type: "color",
    default: "#1b0f06",
    description: "Text and icons drawn on top of the accent color.",
  },
  "--nd-radius": {
    type: "length",
    default: "22px",
    description: "Corner radius of the large surfaces; smaller ones scale from it.",
  },
} as const;

/** Resolves one of the public variables with its declared default (`cssVar` of the styles context). */
export type NdCssVar = (name: keyof typeof ND_CSS_VARS) => string;

/** How a component's element sits in the page's flow. */
export type HostDisplay = "block" | "inline-block" | "inline-flex";

/** A spring with one soft overshoot, for things that land (thumbs, arcs, digits). */
const SPRING =
  "linear(0, 0.009, 0.035 2.1%, 0.141 4.4%, 0.723 12.9%, 0.938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, 0.991, 0.977 51%, 0.974 53.8%, 0.975 57.1%, 0.997 69.8%, 1.003 76.9%, 1.004 83.8%, 1)";

/**
 * The base rules of the system, first in every component's `styles`.
 *
 * @param cssVar - The `cssVar` of the styles context: resolves a public variable with its default.
 * @param display - How the element sits in the flow. A `block` also isolates its layout
 * (`contain`); an inline one keeps its text baseline, so it can sit in a line of text.
 * @returns One text: the token block on `.nd`, the theme classes, the shared helpers (`.nd-num`,
 * `.nd-sr`, `.nd-rise`) and the reduced-motion and forced-colors rules.
 */
export const baseStyles = (cssVar: NdCssVar, display: HostDisplay = "block"): string => css`
  :host {
    display: ${display};
    ${display === "block" ? "contain: layout style;" : "vertical-align: middle;"}
  }
  :host([hidden]) {
    display: none;
  }
  .nd {
    --nd-dir: 1;
    --g-a: ${cssVar("--nd-accent")};
    --g-on-a: ${cssVar("--nd-on-accent")};
    --g-r: ${cssVar("--nd-radius")};
    --g-r2: calc(var(--g-r) * 0.64);
    --g-r3: calc(var(--g-r) * 0.42);
    --g-ink: light-dark(#17130e, #f4f0e8);
    --g-ink2: color-mix(in oklab, var(--g-ink) 66%, transparent);
    --g-ink3: color-mix(in oklab, var(--g-ink) 42%, transparent);
    --g-fill: color-mix(in oklab, var(--g-ink) 6%, transparent);
    --g-fill2: color-mix(in oklab, var(--g-ink) 11%, transparent);
    --g-line: color-mix(in oklab, var(--g-ink) 14%, transparent);
    --g-raise: light-dark(#ffffff, #4b4741);
    --g-a-soft: color-mix(in oklab, var(--g-a) 16%, transparent);
    --g-a-glow: color-mix(in oklab, var(--g-a) 45%, transparent);
    --g-a-text: light-dark(
      color-mix(in oklab, var(--g-a) 70%, #000000),
      color-mix(in oklab, var(--g-a) 82%, #ffffff)
    );
    --g-good: light-dark(#0b7a55, #5fe0a8);
    --g-bad: light-dark(#c2331f, #ff8f7a);
    --g-warn: light-dark(#9a5b00, #ffc56b);
    --g-a-hover: color-mix(in oklab, var(--g-a) 24%, transparent);
    --g-glare: inset 0 1px 0 color-mix(in oklab, #ffffff 38%, transparent);
    --g-shadow:
      0 1px 1px color-mix(in oklab, #000000 8%, transparent),
      0 12px 28px -14px color-mix(in oklab, #000000 34%, transparent);
    --g-spring: ${SPRING};
    --g-out: cubic-bezier(0.22, 1, 0.36, 1);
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
    font-weight: 450;
    color: var(--g-ink);
    -webkit-font-smoothing: antialiased;
    text-align: start;
  }
  .nd-light {
    color-scheme: light;
  }
  .nd-dark {
    color-scheme: dark;
  }
  .nd *,
  .nd *::before,
  .nd *::after {
    box-sizing: border-box;
  }
  .nd :focus-visible {
    outline: 2px solid var(--g-a-text);
    outline-offset: 3px;
  }
  .nd-num {
    font-variant-numeric: tabular-nums;
    font-feature-settings: "ss01", "cv11";
    letter-spacing: -0.04em;
    font-weight: 620;
  }
  /* Right-to-left text: what shifts along x multiplies by this, and so changes side. */
  .nd:dir(rtl) {
    --nd-dir: -1;
  }
  /* A disabled field: dimmed, and the pointer passes through it. */
  .nd-off {
    opacity: 0.55;
    pointer-events: none;
  }
  /* The unit next to a number; a component sets --g-unit to size it. */
  .nd-unit {
    font-size: var(--g-unit, 0.42em);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--g-ink2);
  }
  /* A link inside a title: it keeps the title's look and underlines under the pointer. */
  .nd-link {
    color: inherit;
    text-decoration: none;
    border-radius: 4px;
  }
  .nd-link:hover {
    text-decoration: underline;
  }
  .nd-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  /* The entrance: an element with .nd-rise waits, lower and transparent, while its root has
     .nd-wait. --nd-i staggers it by steps, --nd-delay adds a fixed wait, --nd-rise sets how far
     it travels. */
  .nd-rise {
    transition:
      opacity 0.5s var(--g-out),
      transform 0.7s var(--g-spring);
    transition-delay: calc(var(--nd-i, 0) * 70ms + var(--nd-delay, 0s));
  }
  .nd-wait .nd-rise,
  .nd-wait.nd-rise {
    opacity: 0;
    transform: translateY(var(--nd-rise, 16px));
  }
  /* Zero specificity, so any rule of a component wins. */
  :where(.nd) :where(button, a) {
    -webkit-tap-highlight-color: transparent;
  }
  @media (prefers-reduced-motion: reduce) {
    .nd *,
    .nd *::before,
    .nd *::after {
      animation: none !important;
      transition: none !important;
    }
  }
  @media (forced-colors: active) {
    .nd {
      --g-a: Highlight;
      --g-on-a: HighlightText;
      --g-line: CanvasText;
    }
  }
`;

/**
 * The class of a component's root element.
 *
 * @param theme - The `theme` prop.
 * @param seen - Whether the component has been seen (`useSeen`); `nd-wait` marks the state before.
 * Pass `true` for a component with no entrance.
 * @param extra - More classes of the component's own.
 * @returns `nd`, the theme class when one is forced, `nd-wait` before first sight, then `extra`.
 */
export const rootClass = (
  theme: ThemeName,
  seen: boolean,
  ...extra: readonly ClassName[]
): string => cx("nd", theme !== "auto" && `nd-${theme}`, !seen && "nd-wait", ...extra);
