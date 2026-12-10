import { describe, expect, it } from "vitest";

import { SAMPLES, blend, heightAt, resample, sparkPath, toHeights } from "../src/spark";

describe("resample", () => {
  it("gives every series the same number of points, keeping its ends", () => {
    const samples = resample([10, 20, 30]);
    expect(samples).toHaveLength(SAMPLES);
    expect(samples[0]).toBe(10);
    expect(samples.at(-1)).toBe(30);
  });

  it("interpolates between the points", () => {
    expect(resample([0, 10], 3)).toEqual([0, 5, 10]);
  });

  it("skips what is not a number, and survives an empty series", () => {
    expect(resample([0, Number.NaN, 10], 3)).toEqual([0, 5, 10]);
    expect(resample([], 2)).toEqual([0, 0]);
  });
});

describe("toHeights", () => {
  it("puts the highest sample at the top (0) and the lowest at the bottom (100)", () => {
    expect(toHeights([10, 30, 20])).toEqual([100, 0, 50]);
  });

  it("centers a flat series", () => {
    expect(toHeights([4, 4])).toEqual([50, 50]);
  });
});

describe("blend", () => {
  it("moves each height toward its target by the progress", () => {
    expect(blend([0, 100], [100, 0], 0)).toEqual([0, 100]);
    expect(blend([0, 100], [100, 0], 0.25)).toEqual([25, 75]);
    expect(blend([0, 100], [100, 0], 1)).toEqual([100, 0]);
  });

  it("starts a new point at its target", () => {
    expect(blend([0], [10, 20], 0.5)).toEqual([5, 20]);
  });
});

describe("sparkPath", () => {
  it("draws one curve per step across the width", () => {
    const path = sparkPath([100, 0, 50]);
    expect(path.startsWith("M0 100")).toBe(true);
    expect(path.match(/C/g)).toHaveLength(2);
    expect(path.endsWith("100 50")).toBe(true);
  });

  it("is empty without heights", () => {
    expect(sparkPath([])).toBe("");
  });
});

describe("heightAt", () => {
  it("reads the drawn line between its samples", () => {
    expect(heightAt([0, 100], 0)).toBe(0);
    expect(heightAt([0, 100], 0.25)).toBe(25);
    expect(heightAt([0, 50, 100], 1)).toBe(100);
    expect(heightAt([0, 100], 2)).toBe(100);
    expect(heightAt([], 0.5)).toBe(50);
  });
});
