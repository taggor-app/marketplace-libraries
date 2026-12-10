import { describe, expect, it } from "vitest";

import { closesAt, pushBack } from "../src/drawer";

describe("pushBack", () => {
  it("reads a drag toward the drawer's edge, whatever the edge", () => {
    expect(pushBack("end", 40, 5, 1)).toBe(40);
    expect(pushBack("start", -40, 5, 1)).toBe(40);
    expect(pushBack("bottom", 3, 60, 1)).toBe(60);
  });

  it("mirrors the start and the end right to left", () => {
    expect(pushBack("end", -40, 0, -1)).toBe(40);
    expect(pushBack("start", 40, 0, -1)).toBe(40);
  });

  it("does nothing for a drag away from the edge", () => {
    expect(pushBack("end", -40, 0, 1)).toBe(0);
    expect(pushBack("bottom", 0, -60, 1)).toBe(0);
  });
});

describe("closesAt", () => {
  it("closes past a third of the drawer's size", () => {
    expect(closesAt(120, 400)).toBe(true);
    expect(closesAt(80, 400)).toBe(false);
    expect(closesAt(10, 0)).toBe(false);
  });
});
