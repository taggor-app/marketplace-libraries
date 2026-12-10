import { describe, expect, it } from "vitest";

import { formatAmount } from "../src/amount";

const style = { format: "number", currency: "USD", decimals: undefined } as const;

describe("formatAmount", () => {
  it("keeps the decimals the amount is written with, at most 2", () => {
    expect(formatAmount("en", 1290, style)).toBe("1,290");
    expect(formatAmount("en", 9.5, style)).toBe("9.5");
    expect(formatAmount("en", 1.23456, style)).toBe("1.23");
  });

  it("follows the language", () => {
    expect(formatAmount("pt-BR", 1290.5, { ...style, decimals: 2 })).toBe("1.290,50");
  });

  it("writes a currency", () => {
    expect(formatAmount("en", 49, { ...style, format: "currency" })).toBe("$49");
    expect(formatAmount("en", 49.9, { ...style, format: "currency", decimals: 2 })).toBe("$49.90");
  });

  it("takes a percent as written", () => {
    expect(formatAmount("en", 12, { ...style, format: "percent" })).toBe("12%");
  });

  it("writes a compact number", () => {
    expect(formatAmount("en", 12400, { ...style, format: "compact" })).toBe("12.4K");
  });
});
