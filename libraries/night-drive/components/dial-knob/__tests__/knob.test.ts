import { describe, expect, it } from "vitest";

import { keyValue, litTicks, pointerShare, steady, TICKS } from "../src/knob";

describe("litTicks", () => {
  it("lights the ticks up to the share turned", () => {
    expect(litTicks(0)).toBeLessThanOrEqual(1);
    expect(litTicks(1)).toBe(TICKS);
    expect(litTicks(0.5)).toBeGreaterThan(litTicks(0.2));
  });
});

describe("pointerShare", () => {
  it("ignores a pointer on the center of the knob", () => {
    expect(pointerShare(1, 1)).toBeUndefined();
  });

  it("reads the start at the lower left, the middle at the top and the end at the lower right", () => {
    expect(pointerShare(-50, 50)).toBeCloseTo(0, 5);
    expect(pointerShare(0, -50)).toBeCloseTo(0.5, 5);
    expect(pointerShare(50, 50)).toBeCloseTo(1, 5);
  });

  it("sends the gap under the knob to the nearer end", () => {
    expect(pointerShare(10, 50)).toBe(1);
    expect(pointerShare(-10, 50)).toBe(0);
  });
});

describe("steady", () => {
  it("follows a small turn", () => {
    expect(steady(0.4, 0.6)).toBe(0.6);
  });

  it("refuses a jump across the gap: it holds the end it was near", () => {
    expect(steady(0.95, 0.02)).toBe(1);
    expect(steady(0.05, 0.98)).toBe(0);
  });
});

describe("keyValue", () => {
  it("follows the slider keys", () => {
    expect(keyValue("ArrowUp", 20, 0, 100, 5)).toBe(25);
    expect(keyValue("ArrowLeft", 20, 0, 100, 5)).toBe(15);
    expect(keyValue("PageUp", 20, 0, 100, 5)).toBe(70);
    expect(keyValue("Home", 20, 0, 100, 5)).toBe(0);
    expect(keyValue("End", 20, 0, 100, 5)).toBe(100);
  });

  it("stops at the limits and ignores other keys", () => {
    expect(keyValue("ArrowUp", 100, 0, 100, 5)).toBe(100);
    expect(keyValue("a", 20, 0, 100, 5)).toBeUndefined();
  });
});
