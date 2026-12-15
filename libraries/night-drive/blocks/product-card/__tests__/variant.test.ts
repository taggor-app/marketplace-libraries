import { describe, expect, it } from "vitest";

import { priceOf, safeColor, scaleOf } from "../src/variant";

describe("safeColor", () => {
  it("lets a hex color through", () => {
    expect(safeColor("#d9623b")).toBe("#d9623b");
    expect(safeColor("#FFF")).toBe("#FFF");
  });

  it("refuses anything else, so nothing else reaches a style", () => {
    expect(safeColor("red")).toBeUndefined();
    expect(safeColor("#12")).toBeUndefined();
    expect(safeColor("url(https://example.com)")).toBeUndefined();
    expect(safeColor(undefined)).toBeUndefined();
  });
});

describe("priceOf", () => {
  it("adds what the size costs to the base price", () => {
    expect(priceOf(89, { id: "max", label: "Max", extra: 70 })).toBe(159);
    expect(priceOf(89, { id: "mini", label: "Mini" })).toBe(89);
    expect(priceOf(89, undefined)).toBe(89);
  });

  it("adds what the color costs too", () => {
    const night = { id: "night", label: "Night", color: "#3b4252", extra: 10 };
    expect(priceOf(89, { id: "max", label: "Max", extra: 70 }, night)).toBe(169);
    expect(priceOf(89, undefined, night)).toBe(99);
  });

  it("stays free of floating-point dust and never goes below zero", () => {
    expect(priceOf(0.1, { id: "s", label: "S", extra: 0.2 })).toBe(0.3);
    expect(priceOf(-5, undefined)).toBe(0);
  });
});

describe("scaleOf", () => {
  it("grows the picture from the smallest size to the largest", () => {
    expect(scaleOf(0, 3)).toBe(0.86);
    expect(scaleOf(1, 3)).toBe(0.97);
    expect(scaleOf(2, 3)).toBe(1.08);
    expect(scaleOf(0, 1)).toBe(1);
  });
});
