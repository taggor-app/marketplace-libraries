import { describe, expect, it } from "vitest";

import { areaPath, labelIndexes, lastChange, plotPoints } from "../src/line";

describe("plotPoints", () => {
  it("spreads the points across the width and maps values to heights", () => {
    const points = plotPoints([0, 30, 60], { min: 0, max: 60, ticks: [] });
    expect(points).toEqual([
      { x: 0, y: 100 },
      { x: 50, y: 50 },
      { x: 100, y: 0 },
    ]);
  });

  it("centers a single point", () => {
    expect(plotPoints([5], { min: 0, max: 10, ticks: [] })).toEqual([{ x: 50, y: 50 }]);
  });
});

describe("areaPath", () => {
  it("closes the line down to the baseline", () => {
    const points = [
      { x: 0, y: 80 },
      { x: 100, y: 60 },
    ];
    expect(areaPath("M0 80L100 60", points)).toBe("M0 80L100 60L100 100L0 100Z");
  });

  it("is empty without points", () => {
    expect(areaPath("", [])).toBe("");
  });
});

describe("labelIndexes", () => {
  it("keeps the last point and at most a handful of labels", () => {
    expect(labelIndexes(4)).toEqual([0, 1, 2, 3]);
    const picked = labelIndexes(12);
    expect(picked.at(-1)).toBe(11);
    expect(picked.length).toBeLessThanOrEqual(6);
  });
});

describe("lastChange", () => {
  it("is the change of the last value against the one before, in whole percent", () => {
    expect(lastChange([100, 112])).toBe(12);
    expect(lastChange([100, 75])).toBe(-25);
  });

  it("is zero without a value before, or from zero", () => {
    expect(lastChange([5])).toBe(0);
    expect(lastChange([0, 5])).toBe(0);
  });
});
