import { describe, expect, it } from "vitest";

import { bandOf, COLUMNS, SCORES, spot, stepScore, TOP } from "../src/score";

describe("the scale", () => {
  it("runs from 0 to 10", () => {
    expect(SCORES).toHaveLength(11);
    expect(SCORES[0]).toBe(0);
    expect(SCORES.at(-1)).toBe(TOP);
  });
});

describe("bandOf", () => {
  it("splits the scores into detractors, passives and promoters", () => {
    expect(bandOf(0)).toBe("low");
    expect(bandOf(6)).toBe("low");
    expect(bandOf(7)).toBe("mid");
    expect(bandOf(8)).toBe("mid");
    expect(bandOf(9)).toBe("high");
    expect(bandOf(10)).toBe("high");
  });
});

describe("stepScore", () => {
  it("starts at 0 from no choice", () => {
    expect(stepScore(undefined, "ArrowRight")).toBe(0);
    expect(stepScore(undefined, "ArrowLeft")).toBe(0);
  });

  it("moves one score and stops at the ends", () => {
    expect(stepScore(4, "ArrowRight")).toBe(5);
    expect(stepScore(TOP, "ArrowUp")).toBe(TOP);
    expect(stepScore(0, "ArrowDown")).toBe(0);
    expect(stepScore(4, "Home")).toBe(0);
    expect(stepScore(4, "End")).toBe(TOP);
    expect(stepScore(4, "a")).toBeUndefined();
  });
});

describe("spot", () => {
  it("places a score on one row when wide and on two when narrow", () => {
    expect(spot(7, COLUMNS.wide)).toEqual({ x: 7, y: 0 });
    expect(spot(7, COLUMNS.narrow)).toEqual({ x: 1, y: 1 });
  });
});
