import { describe, expect, it } from "vitest";

import { filled, GAP_PX, loopSeconds, pillWidth, rowWidth, splitRows } from "../src/marquee";

const pills = [{ label: "Fast" }, { label: "Safe" }, { label: "Fair" }];

describe("splitRows", () => {
  it("deals the pills into two rows, in turn", () => {
    expect(splitRows(pills)).toEqual([[{ label: "Fast" }, { label: "Fair" }], [{ label: "Safe" }]]);
  });

  it("gives both rows the same pill when there is only one", () => {
    const [first, second] = splitRows([{ label: "Solo" }]);
    expect(second).toEqual(first);
  });
});

describe("pillWidth and rowWidth", () => {
  it("estimate a longer word as a wider pill", () => {
    expect(pillWidth("Delivery")).toBeGreaterThan(pillWidth("Fast"));
  });

  it("add the pills and the gaps between them", () => {
    expect(rowWidth(pills)).toBeCloseTo(pills.length * (pillWidth("Fast") + GAP_PX), 5);
    expect(rowWidth([])).toBe(1);
  });
});

describe("filled", () => {
  it("repeats a short row until it covers the width, marking the repeats as copies", () => {
    const row = filled(pills, 960);
    expect(row.length).toBeGreaterThan(pills.length);
    expect(row.length % pills.length).toBe(0);
    expect(row.slice(0, 3).every((pill) => !pill.copy)).toBe(true);
    expect(row.slice(3).every((pill) => pill.copy)).toBe(true);
  });

  it("leaves a row that is wide enough alone, and an empty one empty", () => {
    expect(filled(pills, 10)).toHaveLength(3);
    expect(filled([], 960)).toEqual([]);
  });
});

describe("loopSeconds", () => {
  it("takes longer for a wider row and less time at a higher speed", () => {
    expect(loopSeconds([...pills, ...pills], 40)).toBeGreaterThan(loopSeconds(pills, 40));
    expect(loopSeconds(pills, 80)).toBeLessThan(loopSeconds(pills, 40));
  });

  it("keeps the speed inside sane bounds", () => {
    expect(loopSeconds(pills, 0)).toBe(loopSeconds(pills, 5));
    expect(loopSeconds(pills, Number.NaN)).toBe(loopSeconds(pills, 40));
  });
});
