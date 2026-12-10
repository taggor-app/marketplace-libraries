import { describe, expect, it } from "vitest";

import { movedOption, typedOption } from "../src/pick";

const options = [
  { id: "br", label: "Brazil" },
  { id: "ca", label: "Canada" },
  { id: "cl", label: "Chile" },
  { id: "jp", label: "Japan" },
];

describe("movedOption", () => {
  it("steps with the arrows and stops at the ends", () => {
    expect(movedOption("ArrowDown", 0, 4)).toBe(1);
    expect(movedOption("ArrowDown", 3, 4)).toBe(3);
    expect(movedOption("ArrowUp", 0, 4)).toBe(0);
    expect(movedOption("ArrowDown", -1, 4)).toBe(0);
  });

  it("jumps to the ends, and ignores other keys and an empty list", () => {
    expect(movedOption("Home", 2, 4)).toBe(0);
    expect(movedOption("End", 2, 4)).toBe(3);
    expect(movedOption("a", 2, 4)).toBeUndefined();
    expect(movedOption("ArrowDown", 0, 0)).toBeUndefined();
  });
});

describe("typedOption", () => {
  it("finds the first option that starts with the text, whatever its case", () => {
    expect(typedOption(options, "ch", -1)).toBe(2);
    expect(typedOption(options, "J", 0)).toBe(3);
    expect(typedOption(options, "x", 0)).toBe(-1);
  });

  it("steps through the options of a repeated letter, wrapping around", () => {
    expect(typedOption(options, "c", -1)).toBe(1);
    expect(typedOption(options, "cc", 1)).toBe(2);
    expect(typedOption(options, "c", 2)).toBe(1);
  });
});
