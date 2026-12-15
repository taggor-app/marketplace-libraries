import { describe, expect, it } from "vitest";

import { describedBy } from "../fields";

describe("describedBy", () => {
  it("points at the error, else the hint, else what the field falls back to", () => {
    expect(describedBy("Wrong", "Help")).toBe("err");
    expect(describedBy(undefined, "Help", "fine")).toBe("hint");
    expect(describedBy(undefined, undefined, "fine")).toBe("fine");
    expect(describedBy(undefined, undefined)).toBeUndefined();
  });
});
