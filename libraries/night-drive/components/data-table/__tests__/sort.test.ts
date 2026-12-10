import { describe, expect, it } from "vitest";

import { nextSort, numberOf, sortedRows } from "../src/sort";

describe("numberOf", () => {
  it("reads the number whatever is written around it", () => {
    expect(numberOf("$1,250.50")).toBe(1250.5);
    expect(numberOf("R$ 1.250,50")).toBe(1250.5);
    expect(numberOf("12%")).toBe(12);
    expect(numberOf("−3")).toBe(-3);
    expect(numberOf("1,250")).toBe(1250);
  });

  it("gives nothing for a cell without digits", () => {
    expect(numberOf("Paid")).toBeUndefined();
    expect(numberOf("")).toBeUndefined();
  });
});

const rows = [
  ["b", "$20.00"],
  ["a", "$100.00"],
  ["C", "$3.50"],
];

describe("sortedRows", () => {
  it("keeps the page's order without a sort", () => {
    expect(sortedRows(rows, undefined, "en")).toBe(rows);
  });

  it("sorts texts whatever their case, and numbers as numbers", () => {
    const names = (sorted: readonly (readonly string[])[]) => sorted.map((row) => row[0]);
    expect(names(sortedRows(rows, { column: 0, direction: "ascending" }, "en"))).toEqual([
      "a",
      "b",
      "C",
    ]);
    expect(names(sortedRows(rows, { column: 1, direction: "ascending" }, "en"))).toEqual([
      "C",
      "b",
      "a",
    ]);
    expect(names(sortedRows(rows, { column: 1, direction: "descending" }, "en"))).toEqual([
      "a",
      "b",
      "C",
    ]);
  });
});

describe("nextSort", () => {
  it("goes ascending, descending, then back to the page's order", () => {
    const up = nextSort(undefined, 1);
    expect(up).toEqual({ column: 1, direction: "ascending" });
    const down = nextSort(up, 1);
    expect(down).toEqual({ column: 1, direction: "descending" });
    expect(nextSort(down, 1)).toBeUndefined();
    expect(nextSort(down, 0)).toEqual({ column: 0, direction: "ascending" });
  });
});
