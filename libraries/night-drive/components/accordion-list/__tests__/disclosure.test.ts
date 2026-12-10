import { describe, expect, it } from "vitest";

import { initialOpen, toggled } from "../src/disclosure";

const ids = ["a", "b", "c"];

describe("initialOpen", () => {
  it("keeps the ids that exist, in the order of the rows, without repeats", () => {
    expect(initialOpen(["c", "zz", "a", "a"], ids, "multiple")).toEqual(["a", "c"]);
  });

  it("keeps one row in single mode", () => {
    expect(initialOpen(["c", "a"], ids, "single")).toEqual(["a"]);
    expect(initialOpen([], ids, "single")).toEqual([]);
  });
});

describe("toggled", () => {
  it("closes an open row", () => {
    expect(toggled(["a", "b"], "a", "multiple")).toEqual(["b"]);
    expect(toggled(["a"], "a", "single")).toEqual([]);
  });

  it("opens a row, alone in single mode", () => {
    expect(toggled(["a"], "b", "multiple")).toEqual(["a", "b"]);
    expect(toggled(["a"], "b", "single")).toEqual(["b"]);
  });
});
