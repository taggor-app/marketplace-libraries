import { describe, expect, it } from "vitest";

import { orderSelected, toggle } from "../src/chips";

describe("orderSelected", () => {
  it("keeps only real chips, once, in the order of the chips", () => {
    expect(orderSelected(["c", "zz", "a", "a"], ["a", "b", "c"])).toEqual(["a", "c"]);
    expect(orderSelected([], ["a"])).toEqual([]);
  });
});

describe("toggle", () => {
  it("adds a chip that is off and removes one that is on", () => {
    expect(toggle(["a"], "b")).toEqual(["a", "b"]);
    expect(toggle(["a", "b"], "a")).toEqual(["b"]);
  });
});
