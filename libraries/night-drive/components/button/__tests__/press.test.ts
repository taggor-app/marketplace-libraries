import { describe, expect, it } from "vitest";

import { pull, PULL_PX } from "../src/press";

describe("pull", () => {
  it("is zero at the center and never negative zero", () => {
    expect(Object.is(pull(0), 0)).toBe(true);
    expect(Object.is(pull(-0.001), 0)).toBe(true);
  });

  it("grows with the offset, in tenths of a pixel", () => {
    expect(pull(0.5)).toBe(PULL_PX / 2);
    expect(pull(-0.33)).toBe(-1.3);
  });

  it("stops at the edges", () => {
    expect(pull(3)).toBe(PULL_PX);
    expect(pull(-3)).toBe(-PULL_PX);
  });
});
