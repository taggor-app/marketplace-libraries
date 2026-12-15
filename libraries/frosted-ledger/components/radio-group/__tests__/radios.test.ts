import { describe, expect, it } from "vitest";

import { indexOfId, tabStop } from "../src/radios";

const options = [
  { id: "a", label: "A" },
  { id: "b", label: "B" },
];

describe("indexOfId", () => {
  it("finds the chosen option, or none", () => {
    expect(indexOfId(options, "b")).toBe(1);
    expect(indexOfId(options, "z")).toBe(-1);
    expect(indexOfId(options, undefined)).toBe(-1);
  });
});

describe("tabStop", () => {
  it("puts the tab stop on the chosen option, or on the first", () => {
    expect(tabStop(1, 2)).toBe(1);
    expect(tabStop(-1, 2)).toBe(0);
    expect(tabStop(5, 2)).toBe(0);
  });
});
