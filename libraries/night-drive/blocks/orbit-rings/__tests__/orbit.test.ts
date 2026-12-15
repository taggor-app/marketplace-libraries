import { describe, expect, it } from "vitest";

import { MAX_RINGS, place, ringRadius, turnsBack, turnSeconds } from "../src/orbit";

describe("place", () => {
  it("spaces the nodes of a ring evenly, in the order given", () => {
    const { rings, nodes } = place([
      { label: "A" },
      { label: "B" },
      { label: "C" },
      { label: "D" },
    ]);
    expect(rings).toBe(1);
    expect(nodes.map((node) => node.angle)).toEqual([-90, 0, 90, 180]);
    expect(nodes.every((node) => node.icon === "dot" && node.ring === 1)).toBe(true);
  });

  it("numbers the rings in use from 1, without a gap", () => {
    const { rings, nodes } = place([
      { label: "A", ring: 3 },
      { label: "B", ring: 1 },
      { label: "C", ring: 3, icon: "cart" },
    ]);
    expect(rings).toBe(2);
    expect(nodes.map((node) => node.ring)).toEqual([2, 1, 2]);
    expect(nodes[2]?.icon).toBe("cart");
  });

  it("keeps a ring number inside the rings that exist", () => {
    const { nodes } = place([
      { label: "A", ring: 99 },
      { label: "B", ring: -4 },
    ]);
    expect(nodes.map((node) => node.ring)).toEqual([2, 1]);
    expect(MAX_RINGS).toBe(3);
  });
});

describe("ringRadius", () => {
  it("grows with the ring, the outer one reaching half the width", () => {
    const inner = ringRadius(1, 3);
    const outer = ringRadius(3, 3);
    expect(outer.cqw).toBe(50);
    expect(inner.cqw).toBeLessThan(outer.cqw);
    expect(outer.px).toBeLessThan(0);
  });
});

describe("turnSeconds and turnsBack", () => {
  it("turn outer rings slower, and faster with more speed", () => {
    expect(turnSeconds(2, 1)).toBeGreaterThan(turnSeconds(1, 1));
    expect(turnSeconds(1, 2)).toBeLessThan(turnSeconds(1, 1));
  });

  it("stand still at speed zero", () => {
    expect(turnSeconds(1, 0)).toBe(0);
  });

  it("send neighbor rings in opposite directions", () => {
    expect(turnsBack(1)).toBe(false);
    expect(turnsBack(2)).toBe(true);
  });
});
