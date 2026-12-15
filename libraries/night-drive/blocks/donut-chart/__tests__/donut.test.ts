import { describe, expect, it } from "vitest";

import { arcs, share, total } from "../src/donut";

const segments = [
  { label: "A", value: 50 },
  { label: "B", value: 30 },
  { label: "C", value: 20 },
];

describe("total and share", () => {
  it("add the parts and give each its whole percentage", () => {
    expect(total(segments)).toBe(100);
    expect(share(30, 100)).toBe(30);
    expect(share(1, 3)).toBe(33);
  });

  it("are zero for an empty whole", () => {
    expect(total([])).toBe(0);
    expect(share(5, 0)).toBe(0);
  });
});

describe("arcs", () => {
  it("lays the segments one after the other around the ring, with a gap between them", () => {
    const rings = arcs(segments, 2);
    expect(rings).toEqual([
      { start: 1, length: 48 },
      { start: 51, length: 28 },
      { start: 81, length: 18 },
    ]);
  });

  it("closes the ring for a single segment", () => {
    expect(arcs([{ label: "A", value: 7 }], 2)).toEqual([{ start: 0, length: 100 }]);
  });

  it("draws nothing for a segment worth zero", () => {
    expect(arcs([segments[0]!, { label: "Z", value: 0 }, segments[1]!], 2)[1]?.length).toBe(0);
  });
});
