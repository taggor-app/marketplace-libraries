import { describe, expect, it } from "vitest";

import { rollOffset } from "../roll";

describe("rollOffset", () => {
  it("moves a column one spaced line per digit, its digit in the middle of the window", () => {
    expect(rollOffset(0)).toBe(-0.2);
    expect(rollOffset(1)).toBe(-1.6);
    expect(rollOffset(9)).toBe(-12.8);
  });
});
