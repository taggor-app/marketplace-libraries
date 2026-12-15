import { describe, expect, it } from "vitest";

import { indexOfOption, thumbInsets } from "../src/segments";

const options = [
  { id: "a", label: "A" },
  { id: "b", label: "B" },
  { id: "c", label: "C" },
];

describe("indexOfOption", () => {
  it("finds the option by id", () => {
    expect(indexOfOption(options, "c")).toBe(2);
  });

  it("falls back to the first option", () => {
    expect(indexOfOption(options, "zz")).toBe(0);
    expect(indexOfOption(options, undefined)).toBe(0);
  });
});

describe("thumbInsets", () => {
  it("places the thumb under one of the equal columns", () => {
    expect(thumbInsets(0, 2)).toEqual({ left: 0, right: 50 });
    expect(thumbInsets(1, 2)).toEqual({ left: 50, right: 0 });
    expect(thumbInsets(1, 3)).toEqual({ left: 33.333, right: 33.333 });
  });

  it("is empty for no option", () => {
    expect(thumbInsets(0, 0)).toEqual({ left: 0, right: 0 });
  });
});
