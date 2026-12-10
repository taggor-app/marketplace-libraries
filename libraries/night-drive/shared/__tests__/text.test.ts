import { describe, expect, it } from "vitest";

import { busyLeft, MIN_BUSY_MS } from "../submit";
import { givenText, looksLikeEmail, looksLikeNumber, looksLikePhone, looksLikeUrl } from "../text";

describe("looksLikeEmail", () => {
  it("accepts ordinary addresses", () => {
    expect(looksLikeEmail("ada@example.com")).toBe(true);
    expect(looksLikeEmail("ada.lovelace+news@mail.example.co.uk")).toBe(true);
  });

  it("refuses what cannot be an address", () => {
    expect(looksLikeEmail("ada")).toBe(false);
    expect(looksLikeEmail("ada@example")).toBe(false);
    expect(looksLikeEmail("ada@example.c")).toBe(false);
    expect(looksLikeEmail("ada lovelace@example.com")).toBe(false);
    expect(looksLikeEmail(`${"a".repeat(250)}@example.com`)).toBe(false);
  });
});

describe("busyLeft", () => {
  it("is what is left of the least time a spinner stays", () => {
    expect(busyLeft(1000, 1000)).toBe(MIN_BUSY_MS);
    expect(busyLeft(1000, 1200)).toBe(MIN_BUSY_MS - 200);
    expect(busyLeft(1000, 5000)).toBe(0);
  });

  it("does not grow when the clock went backwards", () => {
    expect(busyLeft(1000, 900)).toBe(MIN_BUSY_MS);
  });
});

describe("givenText", () => {
  it("is the text when there is one", () => {
    expect(givenText("Hello")).toBe("Hello");
  });

  it("is nothing for a missing or blank text", () => {
    expect(givenText(undefined)).toBeUndefined();
    expect(givenText("")).toBeUndefined();
    expect(givenText("  ")).toBeUndefined();
  });
});

describe("looksLikeUrl", () => {
  it("takes an http or https address with a host that has a dot", () => {
    expect(looksLikeUrl("https://example.com/a?b=1")).toBe(true);
    expect(looksLikeUrl("http://shop.example.co")).toBe(true);
    expect(looksLikeUrl("example.com")).toBe(false);
    expect(looksLikeUrl("https://example")).toBe(false);
    expect(looksLikeUrl("https://example.com/a b")).toBe(false);
  });
});

describe("looksLikePhone", () => {
  it("takes digits with the usual separators, six digits or more", () => {
    expect(looksLikePhone("+55 (11) 91234-5678")).toBe(true);
    expect(looksLikePhone("12345")).toBe(false);
    expect(looksLikePhone("call me")).toBe(false);
  });
});

describe("looksLikeNumber", () => {
  it("takes a number with a dot or a comma for the decimals, and nothing else", () => {
    expect(looksLikeNumber("-12")).toBe(true);
    expect(looksLikeNumber("1500,50")).toBe(true);
    expect(looksLikeNumber("1e3")).toBe(false);
    expect(looksLikeNumber("1,000.5")).toBe(false);
  });
});
