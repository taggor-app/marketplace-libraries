import { describe, expect, it } from "vitest";

import { clamp, decimalsOf, roundTo, shareOf, snap, stepDecimals } from "../numbers";

describe("clamp", () => {
  it("holds a value inside the range", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it("gives min for an inverted range", () => {
    expect(clamp(5, 10, 0)).toBe(10);
  });
});

describe("roundTo", () => {
  it("rounds to the digits asked", () => {
    expect(roundTo(1.005, 2)).toBe(1);
    expect(roundTo(2.345, 1)).toBe(2.3);
    expect(roundTo(2.5)).toBe(3);
  });

  it("never returns negative zero", () => {
    expect(Object.is(roundTo(-0.001, 2), 0)).toBe(true);
  });
});

describe("decimalsOf", () => {
  it("counts the decimals a number is written with", () => {
    expect(decimalsOf(1)).toBe(0);
    expect(decimalsOf(0.5)).toBe(1);
    expect(decimalsOf(0.25)).toBe(2);
    expect(decimalsOf(Number.NaN)).toBe(0);
  });
});

describe("snap", () => {
  it("moves to the nearest step from min", () => {
    expect(snap(7, 0, 10, 5)).toBe(5);
    expect(snap(8, 0, 10, 5)).toBe(10);
    expect(snap(4, 1, 10, 2)).toBe(5);
  });

  it("stays free of floating-point dust", () => {
    expect(snap(0.30000000000000004, 0, 1, 0.1)).toBe(0.3);
  });

  it("holds the value in the range, and accepts any value without a step", () => {
    expect(snap(99, 0, 10, 1)).toBe(10);
    expect(snap(3.14, 0, 10, 0)).toBe(3.14);
  });
});

describe("shareOf", () => {
  it("is 0 at min, 1 at max and 0 for an empty range", () => {
    expect(shareOf(0, 0, 10)).toBe(0);
    expect(shareOf(10, 0, 10)).toBe(1);
    expect(shareOf(2.5, 0, 10)).toBe(0.25);
    expect(shareOf(5, 3, 3)).toBe(0);
  });
});

describe("stepDecimals", () => {
  it("is the most decimals the step or the start is written with", () => {
    expect(stepDecimals(1, 0)).toBe(0);
    expect(stepDecimals(0.5, 0)).toBe(1);
    expect(stepDecimals(1, 0.25)).toBe(2);
  });
});
