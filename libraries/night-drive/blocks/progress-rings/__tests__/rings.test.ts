import { describe, expect, it } from "vitest";

import { OUTER, overall, radius, STEP } from "../src/rings";

describe("radius", () => {
  it("steps inward from the outer ring", () => {
    expect(radius(0)).toBe(OUTER);
    expect(radius(2)).toBe(OUTER - 2 * STEP);
  });
});

describe("overall", () => {
  it("is the average progress of the rings, in whole percent", () => {
    expect(
      overall([
        { label: "A", value: 50, max: 100 },
        { label: "B", value: 3, max: 3 },
      ]),
    ).toBe(75);
  });

  it("caps a ring past its goal, and is zero without rings or goals", () => {
    expect(overall([{ label: "A", value: 500, max: 100 }])).toBe(100);
    expect(overall([{ label: "A", value: 5, max: 0 }])).toBe(0);
    expect(overall([])).toBe(0);
  });
});
