import { describe, expect, it } from "vitest";

import { depthOf, dragPosition, snapIndex } from "../src/slider";

describe("dragPosition", () => {
  it("moves against the drag, one card per step", () => {
    expect(dragPosition(2, -100, 100, 5)).toBe(3);
    expect(dragPosition(2, 50, 100, 5)).toBe(1.5);
  });

  it("lets the ends be pulled a little, and no further", () => {
    const pastStart = dragPosition(0, 5000, 100, 5);
    expect(pastStart).toBeLessThan(0);
    expect(pastStart).toBeGreaterThan(-1);
    expect(dragPosition(4, -5000, 100, 5)).toBeLessThan(5);
  });

  it("stays put without a step", () => {
    expect(dragPosition(2, 80, 0, 5)).toBe(2);
  });
});

describe("snapIndex", () => {
  it("stays on the card after a short drag", () => {
    expect(snapIndex(2, -10, 100, 5)).toBe(2);
  });

  it("moves by the cards the drag covered, at least one, inside the list", () => {
    expect(snapIndex(2, -60, 100, 5)).toBe(3);
    expect(snapIndex(2, 240, 100, 5)).toBe(0);
    expect(snapIndex(4, -300, 100, 5)).toBe(4);
  });
});

describe("depthOf", () => {
  it("is zero for the card at the center and grows to the sides, up to a reach", () => {
    expect(depthOf(2, 2)).toEqual({ side: 0, away: 0 });
    expect(depthOf(3, 2)).toEqual({ side: 1, away: 1 });
    expect(depthOf(0, 1.5)).toEqual({ side: -1.5, away: 1.5 });
    expect(depthOf(9, 0).away).toBe(depthOf(4, 0).away);
  });
});
