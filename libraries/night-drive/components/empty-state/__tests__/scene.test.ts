import { describe, expect, it } from "vitest";

import { signalArc, sparkle, VARIANTS } from "../src/scene";

describe("the scenes", () => {
  it("are search, inbox and offline", () => {
    expect([...VARIANTS]).toEqual(["search", "inbox", "offline"]);
  });
});

describe("sparkle", () => {
  it("draws a closed four-point star around its center", () => {
    const path = sparkle(10, 10, 4);
    expect(path.startsWith("M10 6")).toBe(true);
    expect(path.endsWith("Z")).toBe(true);
    expect(path.match(/Q/g)).toHaveLength(4);
    expect(path).toContain("14 10");
    expect(path).toContain("6 10");
  });

  it("takes the size as a distance, whatever its sign", () => {
    expect(sparkle(0, 0, -3)).toBe(sparkle(0, 0, 3));
  });
});

describe("signalArc", () => {
  it("draws an arc over the center, from the upper left to the upper right", () => {
    expect(signalArc(0, 0, 10)).toBe("M-7.1 -7.1A10 10 0 0 1 7.1 -7.1");
  });
});
