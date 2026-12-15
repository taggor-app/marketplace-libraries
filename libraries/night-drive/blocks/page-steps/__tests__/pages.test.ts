import { describe, expect, it } from "vitest";

import { pageLink, slotsOf } from "../src/pages";

describe("slotsOf", () => {
  it("shows every page of a short list", () => {
    expect(slotsOf(1, 1)).toEqual([1]);
    expect(slotsOf(5, 3)).toEqual([1, 2, 3, 4, 5]);
    expect(slotsOf(0, 1)).toEqual([]);
  });

  it("keeps the ends and the pages around the current one, with gaps between", () => {
    expect(slotsOf(20, 10)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
    expect(slotsOf(20, 10, 2)).toEqual([1, "gap", 8, 9, 10, 11, 12, "gap", 20]);
  });

  it("keeps the same number of slots near the ends", () => {
    expect(slotsOf(20, 1)).toEqual([1, 2, 3, 4, "gap", 20]);
    expect(slotsOf(20, 20)).toEqual([1, "gap", 17, 18, 19, 20]);
  });

  it("shows a single page left out instead of a gap", () => {
    expect(slotsOf(7, 4)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("holds a page out of range at the ends", () => {
    expect(slotsOf(20, 99)).toEqual(slotsOf(20, 20));
  });
});

describe("pageLink", () => {
  it("puts the page in the pattern", () => {
    expect(pageLink("/blog?page={page}", 3)).toBe("/blog?page=3");
  });

  it("gives nothing without a pattern or without the placeholder", () => {
    expect(pageLink(undefined, 3)).toBeUndefined();
    expect(pageLink("/blog", 3)).toBeUndefined();
  });
});
