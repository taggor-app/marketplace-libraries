import { describe, expect, it } from "vitest";

import { keySteps, moveBy, repeatDelay } from "../src/stepper";

describe("moveBy", () => {
  it("moves by whole steps inside the range", () => {
    expect(moveBy(2, 1, 1, 10, 1)).toEqual({ value: 3, hit: false });
    expect(moveBy(2, -1, 1, 10, 1)).toEqual({ value: 1, hit: false });
    expect(moveBy(0.2, 1, 0, 1, 0.1)).toEqual({ value: 0.3, hit: false });
  });

  it("stops at a limit, and reports a move that could not happen", () => {
    expect(moveBy(9, 5, 1, 10, 1)).toEqual({ value: 10, hit: false });
    expect(moveBy(10, 1, 1, 10, 1)).toEqual({ value: 10, hit: true });
    expect(moveBy(1, -1, 1, 10, 1)).toEqual({ value: 1, hit: true });
  });
});

describe("keySteps", () => {
  it("follows the spinbutton pattern", () => {
    expect(keySteps("ArrowUp")).toBe(1);
    expect(keySteps("ArrowDown")).toBe(-1);
    expect(keySteps("PageUp")).toBe(10);
    expect(keySteps("PageDown")).toBe(-10);
    expect(keySteps("End")).toBe(Number.POSITIVE_INFINITY);
    expect(keySteps("Home")).toBe(Number.NEGATIVE_INFINITY);
    expect(keySteps("a")).toBeUndefined();
  });
});

describe("repeatDelay", () => {
  it("waits before the first repeat, then speeds up to a floor", () => {
    expect(repeatDelay(0)).toBe(420);
    expect(repeatDelay(1)).toBe(120);
    expect(repeatDelay(2)).toBeLessThan(repeatDelay(1));
    expect(repeatDelay(100)).toBe(45);
  });
});
