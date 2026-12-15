import { describe, expect, it } from "vitest";

import { indexOfId, tabStop } from "../src/radios";

const OPTIONS = [
  { id: "a", label: "A" },
  { id: "b", label: "B" },
];

describe("indexOfId", () => {
  it("finds the chosen option, or none", () => {
    expect(indexOfId(OPTIONS, "b")).toBe(1);
    expect(indexOfId(OPTIONS, "z")).toBe(-1);
    expect(indexOfId(OPTIONS, undefined)).toBe(-1);
  });
});

describe("tabStop", () => {
  it("is the chosen option, or the first", () => {
    expect(tabStop(1, 2)).toBe(1);
    expect(tabStop(-1, 2)).toBe(0);
    expect(tabStop(5, 2)).toBe(0);
  });
});
