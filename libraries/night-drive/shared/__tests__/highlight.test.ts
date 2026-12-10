import { describe, expect, it } from "vitest";

import { activeIndex } from "../highlight";

describe("activeIndex", () => {
  it("prefers the item under the pointer over the pinned one", () => {
    expect(activeIndex(1, 2, 3)).toBe(1);
    expect(activeIndex(null, 2, 3)).toBe(2);
    expect(activeIndex(null, null, 3)).toBeNull();
  });

  it("ignores an item that no longer exists", () => {
    expect(activeIndex(5, null, 3)).toBeNull();
    expect(activeIndex(-1, null, 3)).toBeNull();
  });
});
