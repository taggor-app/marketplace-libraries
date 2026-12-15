import { describe, expect, it } from "vitest";

import { cleanSelected, press } from "../src/choices";

const ids = ["a", "b", "c"];

describe("cleanSelected", () => {
  it("keeps real options in their order", () => {
    expect(cleanSelected(["c", "zz", "a"], ids, "multiple")).toEqual(["a", "c"]);
  });

  it("keeps one choice in single mode", () => {
    expect(cleanSelected(["c", "a"], ids, "single")).toEqual(["a"]);
  });
});

describe("press", () => {
  it("replaces the choice in single mode", () => {
    expect(press(["a"], "b", "single")).toEqual(["b"]);
    expect(press(["a"], "a", "single")).toEqual(["a"]);
  });

  it("flips a tile in multiple mode", () => {
    expect(press(["a"], "b", "multiple")).toEqual(["a", "b"]);
    expect(press(["a", "b"], "a", "multiple")).toEqual(["b"]);
  });
});
