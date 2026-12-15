import { describe, expect, it } from "vitest";

import { lineWidths, MAX_LINES } from "../src/lines";

describe("lineWidths", () => {
  it("draws full lines and a shorter last one, like a paragraph", () => {
    expect(lineWidths(3)).toEqual([100, 100, 62]);
  });

  it("draws one full line, and keeps the count in range", () => {
    expect(lineWidths(1)).toEqual([100]);
    expect(lineWidths(0)).toEqual([100]);
    expect(lineWidths(Number.NaN)).toEqual([100]);
    expect(lineWidths(99)).toHaveLength(MAX_LINES);
  });
});
