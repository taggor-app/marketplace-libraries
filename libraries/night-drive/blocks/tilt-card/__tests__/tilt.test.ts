import { describe, expect, it } from "vitest";

import { ARTS, FLAT, MAX_TILT, tiltOf, tiltVars } from "../src/tilt";

const box = { left: 100, top: 50, width: 200, height: 100 };

describe("tiltOf", () => {
  it("is flat under the center of the card", () => {
    expect(tiltOf(200, 100, box)).toEqual({ rx: 0, ry: 0, px: 0, py: 0, mx: 50, my: 50 });
  });

  it("leans toward the pointer, up to the limit at a corner", () => {
    const corner = tiltOf(300, 50, box);
    expect(corner.ry).toBe(MAX_TILT);
    expect(corner.rx).toBe(MAX_TILT);
    expect(corner).toMatchObject({ px: 1, py: -1, mx: 100, my: 0 });
  });

  it("holds a pointer outside the card at the edge", () => {
    expect(tiltOf(9999, 100, box).ry).toBe(MAX_TILT);
  });

  it("leans as far as the page asks, or not at all", () => {
    expect(tiltOf(300, 50, box, 4)).toMatchObject({ rx: 4, ry: 4 });
    expect(tiltOf(300, 50, box, 0)).toMatchObject({ rx: 0, ry: 0, mx: 100, my: 0 });
  });

  it("stays flat for a card with no size", () => {
    expect(tiltOf(10, 10, { left: 0, top: 0, width: 0, height: 0 })).toBe(FLAT);
  });
});

describe("tiltVars", () => {
  it("writes the pose as the CSS variables the card reads", () => {
    expect(tiltVars({ rx: 2, ry: -3, px: 0.5, py: -0.25, mx: 75, my: 38 })).toEqual([
      ["--rx", "2deg"],
      ["--ry", "-3deg"],
      ["--px", "0.5"],
      ["--py", "-0.25"],
      ["--mx", "75%"],
      ["--my", "38%"],
    ]);
  });
});

describe("the drawings", () => {
  it("are four", () => {
    expect([...ARTS]).toEqual(["peaks", "orbit", "waves", "layers"]);
  });
});
