import { describe, expect, it } from "vitest";

import { cleanCode } from "../src/code";

describe("cleanCode", () => {
  it("keeps the digits of a number code, whatever came around them", () => {
    expect(cleanCode("123 456", "number", 6)).toBe("123456");
    expect(cleanCode("Your code: 98-76-54", "number", 6)).toBe("987654");
  });

  it("reads a text code in capitals, letters and digits only", () => {
    expect(cleanCode("ab-c 12", "text", 6)).toBe("ABC12");
  });

  it("cuts the code at its length", () => {
    expect(cleanCode("12345678", "number", 6)).toBe("123456");
  });
});
