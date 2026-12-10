import { describe, expect, it } from "vitest";

import { barHeight, peakIndex, total } from "../src/bars";

describe("barHeight", () => {
  it("is the share of the scale, in percent", () => {
    expect(barHeight(30, 60)).toBe(50);
    expect(barHeight(90, 60)).toBe(100);
    expect(barHeight(-5, 60)).toBe(0);
    expect(barHeight(5, 0)).toBe(0);
  });
});

describe("peakIndex", () => {
  it("is the first of the tallest bars, and -1 for no bar", () => {
    expect(peakIndex([3, 9, 9, 1])).toBe(1);
    expect(peakIndex([])).toBe(-1);
  });
});

describe("total", () => {
  it("adds the series, skipping what is not a number", () => {
    expect(total([1, 2, 3])).toBe(6);
    expect(total([1, Number.NaN, 3])).toBe(4);
  });
});
