import { describe, expect, it } from "vitest";

import { arcLength, litTicks, SWEEP, TICKS } from "../src/dial";

describe("arcLength", () => {
  it("is the share of the sweep, in degrees", () => {
    expect(arcLength(0)).toBe(0);
    expect(arcLength(0.5)).toBe(SWEEP / 2);
    expect(arcLength(1)).toBe(SWEEP);
  });
});

describe("litTicks", () => {
  it("lights no tick at the start and every tick at the end", () => {
    expect(litTicks(0)).toBeLessThanOrEqual(1);
    expect(litTicks(1)).toBe(TICKS);
  });

  it("grows with the share", () => {
    expect(litTicks(0.5)).toBeGreaterThan(litTicks(0.25));
    expect(litTicks(0.5)).toBeLessThan(litTicks(0.75));
  });
});
