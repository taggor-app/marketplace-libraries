import { describe, expect, it } from "vitest";

import { clampCurrent, keyTarget, stateOf } from "../src/steps";

describe("clampCurrent", () => {
  it("keeps the step between the first and one past the last (all done)", () => {
    expect(clampCurrent(0, 4)).toBe(1);
    expect(clampCurrent(3, 4)).toBe(3);
    expect(clampCurrent(5, 4)).toBe(5);
    expect(clampCurrent(9, 4)).toBe(5);
  });

  it("rounds, and starts at 1 for a value that is not a number", () => {
    expect(clampCurrent(2.6, 4)).toBe(3);
    expect(clampCurrent(Number.NaN, 4)).toBe(1);
  });
});

describe("stateOf", () => {
  it("is done before the current step, upcoming after it", () => {
    expect(stateOf(1, 2)).toBe("done");
    expect(stateOf(2, 2)).toBe("current");
    expect(stateOf(3, 2)).toBe("upcoming");
  });
});

describe("keyTarget", () => {
  it("moves one step with the arrows and stops at the ends", () => {
    expect(keyTarget(2, "ArrowRight", 4)).toBe(3);
    expect(keyTarget(4, "ArrowDown", 4)).toBe(4);
    expect(keyTarget(2, "ArrowLeft", 4)).toBe(1);
    expect(keyTarget(1, "ArrowUp", 4)).toBe(1);
  });

  it("jumps with Home and End, and ignores other keys", () => {
    expect(keyTarget(2, "Home", 4)).toBe(1);
    expect(keyTarget(2, "End", 4)).toBe(4);
    expect(keyTarget(2, "Enter", 4)).toBeUndefined();
    expect(keyTarget(1, "End", 0)).toBeUndefined();
  });
});
