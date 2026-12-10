import { describe, expect, it } from "vitest";

import { aspectOf, stepped, swipeStep, zoomOrigin } from "../src/gallery";

describe("aspectOf", () => {
  it("reads width over height as the page writes it", () => {
    expect(aspectOf("16/9")).toBe("16 / 9");
    expect(aspectOf(" 4 / 3 ")).toBe("4 / 3");
    expect(aspectOf("1")).toBe("1 / 1");
    expect(aspectOf("1.5")).toBe("1.5 / 1");
  });

  it("ignores anything else, so each picture keeps its own shape", () => {
    expect(aspectOf(undefined)).toBeUndefined();
    expect(aspectOf("wide")).toBeUndefined();
    expect(aspectOf("0/3")).toBeUndefined();
    expect(aspectOf("4/3; color: red")).toBeUndefined();
  });
});

describe("stepped", () => {
  it("moves forward and back, going round at the ends", () => {
    expect(stepped(0, 1, 3)).toBe(1);
    expect(stepped(2, 1, 3)).toBe(0);
    expect(stepped(0, -1, 3)).toBe(2);
    expect(stepped(1, -1, 0)).toBe(0);
  });
});

describe("swipeStep", () => {
  it("brings the next picture with a swipe to the left, the one before with one to the right", () => {
    expect(swipeStep(-80, 400, 1)).toBe(1);
    expect(swipeStep(80, 400, 1)).toBe(-1);
  });

  it("mirrors right to left, and ignores a short swipe", () => {
    expect(swipeStep(80, 400, -1)).toBe(1);
    expect(swipeStep(30, 400, 1)).toBe(0);
    expect(swipeStep(80, 0, 1)).toBe(0);
  });
});

describe("zoomOrigin", () => {
  it("centers the zoom where the pointer is, kept inside the picture", () => {
    expect(zoomOrigin(150, 100, { left: 100, top: 50, width: 200, height: 100 })).toEqual({
      x: 25,
      y: 50,
    });
    expect(zoomOrigin(999, -5, { left: 100, top: 50, width: 200, height: 100 })).toEqual({
      x: 100,
      y: 0,
    });
    expect(zoomOrigin(1, 1, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 50, y: 50 });
  });
});
