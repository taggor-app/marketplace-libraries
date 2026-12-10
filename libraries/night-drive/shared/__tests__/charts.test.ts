import { describe, expect, it } from "vitest";

import { nearestIndex, niceScale, smoothPath } from "../charts";

describe("niceScale", () => {
  it("wraps the series in round bounds with even ticks", () => {
    expect(niceScale([12, 48, 31])).toEqual({ min: 0, max: 60, ticks: [0, 20, 40, 60] });
    expect(niceScale([105, 118])).toEqual({ min: 105, max: 120, ticks: [105, 110, 115, 120] });
    expect(niceScale([0.4, 0.9, 0])).toEqual({ min: 0, max: 1, ticks: [0, 0.5, 1] });
  });

  it("starts from zero when zero is part of the series", () => {
    expect(niceScale([0, 12, 48]).min).toBe(0);
  });

  it("still gives a scale for a flat or empty series", () => {
    const flat = niceScale([5, 5]);
    expect(flat.max).toBeGreaterThan(flat.min);
    expect(niceScale([]).max).toBeGreaterThan(0);
    expect(niceScale([0, 0]).ticks[0]).toBe(0);
  });
});

describe("smoothPath", () => {
  it("draws one curve per step through every point", () => {
    const line = smoothPath([
      { x: 0, y: 80 },
      { x: 50, y: 20 },
      { x: 100, y: 60 },
    ]);
    expect(line.startsWith("M0 80")).toBe(true);
    expect(line.match(/C/g)).toHaveLength(2);
    expect(line.endsWith("100 60")).toBe(true);
  });

  it("is flat at a peak, so the line never rises above the data", () => {
    const line = smoothPath([
      { x: 0, y: 50 },
      { x: 50, y: 10 },
      { x: 100, y: 50 },
    ]);
    const heights = Array.from(line.matchAll(/ (-?[\d.]+)(?=[C ]|$)/g), (match) =>
      Number(match[1]),
    );
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(10);
  });

  it("is empty without points", () => {
    expect(smoothPath([])).toBe("");
  });
});

describe("nearestIndex", () => {
  it("snaps a position along the width to the nearest point", () => {
    expect(nearestIndex(0, 5)).toBe(0);
    expect(nearestIndex(0.49, 5)).toBe(2);
    expect(nearestIndex(2, 5)).toBe(4);
    expect(nearestIndex(0.5, 1)).toBe(0);
  });
});
