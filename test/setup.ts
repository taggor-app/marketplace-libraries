/**
 * Test setup, loaded before every test file.
 *
 * happy-dom has an `IntersectionObserver` that never reports anything, so a component would wait
 * for its entrance forever. Here an observed element is on screen at once: tests read the final,
 * settled state. A test about the state before first sight replaces the observer itself
 * (`vi.stubGlobal("IntersectionObserver", …)`).
 */
import { vi } from "vitest";

class VisibleAtOnce implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "0px";
  readonly scrollMargin = "0px";
  readonly thresholds = [0];
  readonly #report: IntersectionObserverCallback;

  constructor(report: IntersectionObserverCallback) {
    this.#report = report;
  }

  observe(target: Element): void {
    const entry = {
      isIntersecting: true,
      intersectionRatio: 1,
      target,
    } as IntersectionObserverEntry;
    this.#report([entry], this);
  }

  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

vi.stubGlobal("IntersectionObserver", VisibleAtOnce);
