import { describe, expect, it } from "vitest";

import { decimalsFor, formatPercent, withUnit } from "../format";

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

describe("formatPercent", () => {
  it("writes a percentage as the language does", () => {
    expect(formatPercent("en", 12)).toBe("12%");
    expect(formatPercent("en", 12.34, 1)).toBe("12.3%");
    expect(formatPercent("pt-BR", 12.5, 1)).toBe("12,5%");
  });
});

describe("decimalsFor", () => {
  it("takes what the page asked for, else what fits the numbers", () => {
    expect(decimalsFor(2, [1, 2])).toBe(2);
    expect(decimalsFor(undefined, [1, 2])).toBe(0);
    expect(decimalsFor(undefined, [1.5, 2])).toBe(1);
  });
});
