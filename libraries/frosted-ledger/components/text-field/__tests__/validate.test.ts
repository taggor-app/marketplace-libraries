import { describe, expect, it } from "vitest";

import { clip, isComplete, lengthOf, problemOf } from "../src/validate";

describe("problemOf", () => {
  it("accepts an empty optional field and refuses an empty required one", () => {
    expect(problemOf("  ", "text", false)).toBe("none");
    expect(problemOf("  ", "text", true)).toBe("required");
  });

  it("checks an email address", () => {
    expect(problemOf("ada@example.com", "email", true)).toBe("none");
    expect(problemOf("ada@example", "email", true)).toBe("email");
    expect(problemOf("ada example.com", "email", false)).toBe("email");
  });

  it("accepts any free text", () => {
    expect(problemOf("anything at all", "text", true)).toBe("none");
  });

  it("checks a web address, a phone number and a number, and lets text and passwords be", () => {
    expect(problemOf("https://example.com/a", "url", false)).toBe("none");
    expect(problemOf("example", "url", false)).toBe("url");
    expect(problemOf("+55 (11) 91234-5678", "tel", false)).toBe("none");
    expect(problemOf("12ab", "tel", false)).toBe("tel");
    expect(problemOf("12,5", "number", false)).toBe("none");
    expect(problemOf("twelve", "number", false)).toBe("number");
    expect(problemOf("anything", "password", false)).toBe("none");
    expect(problemOf("", "tel", true)).toBe("required");
  });
});

describe("isComplete", () => {
  it("needs a value and no problem", () => {
    expect(isComplete("Ada", "none")).toBe(true);
    expect(isComplete("", "none")).toBe(false);
    expect(isComplete("ada@", "email")).toBe(false);
  });
});

describe("lengthOf and clip", () => {
  it("count characters, not code units", () => {
    expect(lengthOf("a😀b")).toBe(3);
    expect(clip("a😀bc", 2)).toBe("a😀");
  });

  it("leave a short text, or a text with no limit, alone", () => {
    expect(clip("abc", 5)).toBe("abc");
    expect(clip("abc", undefined)).toBe("abc");
  });
});
