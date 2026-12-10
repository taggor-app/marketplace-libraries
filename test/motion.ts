/**
 * Helpers for tests about motion.
 */
import { vi } from "vitest";

/**
 * Makes the visitor ask for less motion until the end of the test, so everything that eases
 * (tweens, morphs, entrances) is at its final value at once and a test can read it. The mock is
 * restored after each test (`restoreMocks`).
 */
export const reduceMotion = (): void => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
};
