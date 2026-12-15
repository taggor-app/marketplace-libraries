import { describe, expect, it } from "vitest";

import { withUnit } from "../format";

describe("withUnit", () => {
  it("joins a sign to the number and spaces a word", () => {
    expect(withUnit("12", "%")).toBe("12%");
    expect(withUnit("21", "°")).toBe("21°");
    expect(withUnit("3", "k")).toBe("3k");
    expect(withUnit("12", "km")).toBe("12 km");
    expect(withUnit("12", " min ")).toBe("12 min");
    expect(withUnit("12", "")).toBe("12");
    expect(withUnit("12", undefined)).toBe("12");
  });
});
