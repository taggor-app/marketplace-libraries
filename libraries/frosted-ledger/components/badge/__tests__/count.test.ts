import { describe, expect, it } from "vitest";

import { isOver } from "../src/count";

describe("isOver", () => {
  it("is over only past the most", () => {
    expect(isOver(99, 99)).toBe(false);
    expect(isOver(100, 99)).toBe(true);
  });
});
