import { describe, expect, it } from "vitest";

import { findMatches, fold, listMatches, moveActive, segments } from "../src/match";

const items = [
  { id: "returns", label: "Returns and refunds" },
  { id: "store", label: "Store locations" },
  { id: "restore", label: "Restore a backup" },
  { id: "cafe", label: "Café menu" },
];

describe("fold", () => {
  it("ignores case and accents, one entry per character", () => {
    expect(fold("Café")).toEqual(["c", "a", "f", "e"]);
  });
});

describe("findMatches", () => {
  it("finds the query anywhere in a label, ignoring case and accents", () => {
    expect(findMatches(items, "CAFE", 5).map((match) => match.item.id)).toEqual(["cafe"]);
  });

  it("ranks a label that starts with the query first, then a word that does, then the rest", () => {
    expect(findMatches(items, "re", 5).map((match) => match.item.id)).toEqual([
      "returns",
      "restore",
      "store",
    ]);
    expect(findMatches(items, "sto", 5).map((match) => match.item.id)).toEqual([
      "store",
      "restore",
    ]);
  });

  it("stops at the limit, and finds nothing for an empty query", () => {
    expect(findMatches(items, "re", 1)).toHaveLength(1);
    expect(findMatches(items, "   ", 5)).toEqual([]);
    expect(findMatches(items, "zzz", 5)).toEqual([]);
  });
});

describe("segments", () => {
  it("cuts the label around the matched text", () => {
    const [match] = findMatches(items, "loc", 5);
    expect(match === undefined ? [] : segments(match)).toEqual(["Store ", "loc", "ations"]);
  });
});

describe("moveActive", () => {
  it("moves the active row and wraps around", () => {
    expect(moveActive(0, "ArrowDown", 3)).toBe(1);
    expect(moveActive(2, "ArrowDown", 3)).toBe(0);
    expect(moveActive(0, "ArrowUp", 3)).toBe(2);
  });

  it("ignores other keys and an empty list", () => {
    expect(moveActive(0, "Enter", 3)).toBeUndefined();
    expect(moveActive(0, "ArrowDown", 0)).toBeUndefined();
  });
});

describe("listMatches", () => {
  it("keeps every item in order and marks the text where a label has it", () => {
    expect(listMatches(items, "sto", 3)).toEqual([
      { item: items[0], start: 0, end: 0 },
      { item: items[1], start: 0, end: 3 },
      { item: items[2], start: 2, end: 5 },
    ]);
  });
});
