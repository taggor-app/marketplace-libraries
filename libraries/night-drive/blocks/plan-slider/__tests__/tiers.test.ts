import { describe, expect, it } from "vitest";

import { position, startIndex } from "../src/tiers";

const tiers = [
  { id: "a", name: "A", upTo: 10, price: 1 },
  { id: "b", name: "B", upTo: 20, price: 2 },
  { id: "c", name: "C", upTo: 30, price: 3 },
];

describe("startIndex", () => {
  it("starts on the tier asked for", () => {
    expect(startIndex(tiers, "c")).toBe(2);
  });

  it("starts on the second tier otherwise", () => {
    expect(startIndex(tiers, undefined)).toBe(1);
    expect(startIndex(tiers, "zz")).toBe(1);
    expect(startIndex(tiers.slice(0, 1), undefined)).toBe(0);
  });
});

describe("position", () => {
  it("spreads the tiers evenly from 0 to 1", () => {
    expect(position(0, 3)).toBe(0);
    expect(position(1, 3)).toBe(0.5);
    expect(position(2, 3)).toBe(1);
    expect(position(0, 1)).toBe(0);
  });
});
