/**
 * The page as the weather's source: read once, and again after a change settles (content,
 * attributes, layout, fonts, the end of a transition it set off, a scroll inside a box, the
 * window's width), between frames, at most about once a second on a page that never stops
 * changing. A hidden tab is not read: what changed meanwhile is read when the visitor comes back.
 */
import type { Rect } from "../core/shapes";
import { readPage, type ReadOptions, type Reading } from "./reader";

/** A change is read after the page is quiet this long, ms... */
const QUIET_MS = 150;
/** ...or after this long at most, on a page that never stops changing. */
const MOST_WAIT_MS = 1000;
/** How long after a change the end of a transition or an animation still belongs to it, ms. */
const EASING_MS = 2000;

export interface PageSource {
  /**
   * The reading for this view. The page is read when there is none yet; while it is watched,
   * later changes (the width too) are read between frames, so a frame never waits for them.
   */
  reading(view: Rect): Reading;
  /** Calls back after the page changed and was read again. Returns the way to stop. */
  watch(changed: () => void): () => void;
  /** Forgets the reading: the next one asked for is read afresh. */
  forget(): void;
}

export interface SourceOptions extends ReadOptions {
  /**
   * Called right before the page is read; what it returns is called right after. The station
   * takes its own layer out of the page's measure meanwhile.
   */
  readonly around?: () => () => void;
}

const viewOfWindow = (): Rect => ({
  x: scrollX,
  y: scrollY,
  width: innerWidth,
  height: innerHeight,
});

export const pageSource = (options: SourceOptions = {}): PageSource => {
  let reading: Reading | undefined;
  let width = -1;
  let watched = false;
  /** Watching for changes, when watched: told every shadow root the reading found. */
  let watchRoots: ((roots: readonly (Document | ShadowRoot)[]) => void) | undefined;

  const read = (view: Rect) => {
    const after = options.around?.();
    try {
      reading = readPage(view, {
        ...options,
        before: reading?.relief,
        roots: (roots) => {
          options.roots?.(roots);
          watchRoots?.(roots);
        },
      });
    } finally {
      after?.();
    }
    width = Math.round(view.width);
  };

  return {
    reading(view) {
      // Unwatched, a new width is read at once. Not a new height: on phones it changes as the
      // address bar shows and hides, while the layout stays the same.
      if (reading === undefined || (!watched && Math.round(view.width) !== width)) read(view);
      return reading as Reading;
    },
    forget() {
      reading = undefined;
    },
    watch(changed) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let idle: number | undefined;
      let since: number | undefined;
      /** Something changed while the tab was hidden. */
      let missed = false;
      watched = true;
      // The page is read when it is quiet, between frames, so a frame never waits for it.
      const now = () => {
        clearTimeout(timer);
        timer = undefined;
        since = undefined;
        if (document.hidden) {
          missed = true;
          return;
        }
        read(viewOfWindow());
        changed();
      };
      const later = () => {
        if (document.hidden) {
          missed = true;
          return;
        }
        const at = performance.now();
        since ??= at;
        clearTimeout(timer);
        timer = setTimeout(
          () => {
            if (typeof requestIdleCallback !== "function") return now();
            if (idle !== undefined) cancelIdleCallback(idle);
            idle = requestIdleCallback(
              () => {
                idle = undefined;
                now();
              },
              { timeout: 300 },
            );
          },
          Math.max(0, Math.min(QUIET_MS, since + MOST_WAIT_MS - at)),
        );
      };
      /** When the page's content or attributes last changed. */
      let changedAt = -Infinity;
      const mutations = new MutationObserver(() => {
        changedAt = performance.now();
        later();
      });
      const watch = (root: Node) =>
        mutations.observe(root, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
        });
      watch(document);
      watchRoots = (roots) => {
        for (const root of roots) if (root !== document) watch(root);
      };
      const sizes = new ResizeObserver(later);
      sizes.observe(document.documentElement);
      // A scroll inside the page (a carousel, a panel) moves what is in it; the page's own does
      // not, but a reading that is due waits for it to pause, so it never lands mid-scroll.
      const scrolled = (event: Event) => {
        const own = event.target === document || event.target === document.documentElement;
        if (!own || timer !== undefined) later();
      };
      const resized = () => {
        if (Math.round(innerWidth) !== width) later();
      };
      // A change that eases in (a panel sliding open, a card fading in) is read again where it
      // ends. A transition that follows no change of the page (a hover) is not worth a reading.
      const eased = (event: Event) => {
        if (performance.now() - changedAt > EASING_MS) return;
        const property = (event as TransitionEvent).propertyName ?? "";
        if (!/color|shadow|outline|filter|cursor/.test(property)) later();
      };
      const shown = () => {
        if (document.hidden || !missed) return;
        missed = false;
        later();
      };
      addEventListener("scroll", scrolled, { capture: true, passive: true });
      addEventListener("resize", resized);
      addEventListener("load", later);
      addEventListener("transitionend", eased, { capture: true, passive: true });
      addEventListener("animationend", eased, { capture: true, passive: true });
      document.addEventListener("visibilitychange", shown);
      let stopped = false;
      void document.fonts?.ready.then(() => {
        if (!stopped) later();
      });
      return () => {
        stopped = true;
        watched = false;
        clearTimeout(timer);
        if (idle !== undefined) cancelIdleCallback(idle);
        watchRoots = undefined;
        mutations.disconnect();
        sizes.disconnect();
        removeEventListener("scroll", scrolled, { capture: true });
        removeEventListener("resize", resized);
        removeEventListener("load", later);
        removeEventListener("transitionend", eased, { capture: true });
        removeEventListener("animationend", eased, { capture: true });
        document.removeEventListener("visibilitychange", shown);
      };
    },
  };
};
