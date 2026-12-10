import { describe, expect, it } from "vitest";

import { describedBy, fieldValue } from "../fields";

describe("fieldValue", () => {
  it("reads the value an element answers", () => {
    const input = document.createElement("input");
    input.value = "Ada";
    expect(fieldValue(input)).toBe("Ada");
  });

  it("is empty for no field, or an element with no value", () => {
    expect(fieldValue(null)).toBe("");
    expect(fieldValue(document.createElement("div"))).toBe("");
  });
});

describe("describedBy", () => {
  it("points at the error, else the hint, else what the field falls back to", () => {
    expect(describedBy("Wrong", "Help")).toBe("err");
    expect(describedBy(undefined, "Help", "fine")).toBe("hint");
    expect(describedBy(undefined, undefined, "fine")).toBe("fine");
    expect(describedBy(undefined, undefined)).toBeUndefined();
  });
});
