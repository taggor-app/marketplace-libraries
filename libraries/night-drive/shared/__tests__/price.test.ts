import { describe, expect, it } from "vitest";

import { formatPrice } from "../price";

describe("formatPrice", () => {
  it("writes a whole price without decimals and any other with two", () => {
    expect(formatPrice("en", 29, "USD")).toBe("$29");
    expect(formatPrice("en", 9.5, "USD")).toBe("$9.50");
  });

  it("uses the decimals it is given", () => {
    expect(formatPrice("en", 29, "USD", 2)).toBe("$29.00");
  });

  it("follows the language and the currency", () => {
    expect(formatPrice("pt-BR", 49.9, "BRL")).toBe("R$ 49,90");
  });
});

describe("currencyDecimals", () => {
  it("answers the currency's own places, and 2 for an unknown code", async () => {
    const { currencyDecimals } = await import("../../shared/price");
    expect(currencyDecimals("USD")).toBe(2);
    expect(currencyDecimals("JPY")).toBe(0);
    expect(currencyDecimals("??")).toBe(2);
  });
});
