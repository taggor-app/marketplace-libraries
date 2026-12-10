import { describe, expect, it } from "vitest";

import { captionOf, SPARK_REACH, sparks, STARS, stepScore } from "../src/stars";

describe("stepScore", () => {
  it("moves one star and stops at the ends", () => {
    expect(stepScore(2, "ArrowRight")).toBe(3);
    expect(stepScore(STARS, "ArrowUp")).toBe(STARS);
    expect(stepScore(2, "ArrowLeft")).toBe(1);
    expect(stepScore(0, "ArrowDown")).toBe(1);
  });

  it("jumps with Home and End, and ignores other keys", () => {
    expect(stepScore(3, "Home")).toBe(1);
    expect(stepScore(3, "End")).toBe(STARS);
    expect(stepScore(3, "a")).toBeUndefined();
  });
});

describe("captionOf", () => {
  it("is the caption of the score, empty when there is none", () => {
    expect(captionOf(["bad", "ok", "good"], 2)).toBe("ok");
    expect(captionOf(["bad"], 4)).toBe("");
  });
});

describe("sparks", () => {
  it("spreads the sparks around the star, within their reach", () => {
    const burst = sparks(8);
    expect(burst).toHaveLength(8);
    expect(burst[0]).toEqual({ x: 0, y: -SPARK_REACH });
    for (const spark of burst)
      expect(Math.hypot(spark.x, spark.y)).toBeLessThanOrEqual(SPARK_REACH + 0.1);
  });

  it("is empty for none", () => {
    expect(sparks(0)).toEqual([]);
    expect(sparks(-2)).toEqual([]);
  });
});
