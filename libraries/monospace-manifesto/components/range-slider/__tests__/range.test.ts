import { describe, expect, it } from "vitest";

import { isLit, MAX_TICKS, tickCount } from "../src/range";

describe("tickCount", () => {
  it("shows one tick per value when they fit", () => {
    expect(tickCount(0, 10, 1)).toBe(11);
    expect(tickCount(0, 100, 25)).toBe(5);
    expect(tickCount(0, MAX_TICKS - 1, 1)).toBe(MAX_TICKS);
  });

  it("falls back to eleven ticks for a long scale, and two for an empty one", () => {
    expect(tickCount(0, 100, 1)).toBe(11);
    expect(tickCount(5, 5, 1)).toBe(2);
  });
});

describe("isLit", () => {
  it("lights the ticks up to the share reached", () => {
    expect(isLit(0, 5, 0)).toBe(true);
    expect(isLit(2, 5, 0.5)).toBe(true);
    expect(isLit(3, 5, 0.5)).toBe(false);
    expect(isLit(0, 1, 1)).toBe(false);
  });
});
