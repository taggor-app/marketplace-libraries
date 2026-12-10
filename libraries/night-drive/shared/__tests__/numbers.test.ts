import { describe, expect, it } from "vitest";

import {
  clamp,
  clampIndex,
  decimalsOf,
  roundTo,
  shareOf,
  snap,
  splitAmount,
  stepDecimals,
} from "../numbers";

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

describe("splitAmount", () => {
  it("splits a symbol before the digits", () => {
    expect(splitAmount("$1,290.50")).toEqual({ before: "$", digits: "1,290.50", after: "" });
  });

  it("splits a symbol after the digits", () => {
    expect(splitAmount("49,90 €")).toEqual({ before: "", digits: "49,90", after: "€" });
    expect(splitAmount("-12%")).toEqual({ before: "-", digits: "12", after: "%" });
  });

  it("keeps a text with no digit whole", () => {
    expect(splitAmount("Free")).toEqual({ before: "", digits: "Free", after: "" });
  });
});

describe("clampIndex", () => {
  it("keeps a whole index inside the list", () => {
    expect(clampIndex(-2, 5)).toBe(0);
    expect(clampIndex(2.4, 5)).toBe(2);
    expect(clampIndex(9, 5)).toBe(4);
  });

  it("is 0 for an empty list or a value that is not a number", () => {
    expect(clampIndex(3, 0)).toBe(0);
    expect(clampIndex(Number.NaN, 5)).toBe(0);
  });
});

describe("stepDecimals", () => {
  it("is the most decimals the step or the start is written with", () => {
    expect(stepDecimals(1, 0)).toBe(0);
    expect(stepDecimals(0.5, 0)).toBe(1);
    expect(stepDecimals(1, 0.25)).toBe(2);
  });
});
