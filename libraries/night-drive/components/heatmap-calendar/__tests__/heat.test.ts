import { describe, expect, it } from "vitest";

import { dateOf, DAYS, level, LEVELS, moveDay, visibleDays } from "../src/heat";

describe("visibleDays", () => {
  it("keeps the last weeks of the series", () => {
    const values = Array.from({ length: 30 }, (_, at) => at);
    const shown = visibleDays(values, 2);
    expect(shown.first).toBe(16);
    expect(shown.days).toHaveLength(2 * DAYS);
    expect(shown.columns).toBe(2);
  });

  it("shows a short series whole, in as many columns as it needs", () => {
    expect(visibleDays([1, 2, 3], 10)).toEqual({ first: 0, days: [1, 2, 3], columns: 1 });
    expect(
      visibleDays(
        Array.from({ length: 8 }, () => 1),
        10,
      ).columns,
    ).toBe(2);
  });
});

describe("level", () => {
  it("grades a value against the highest, from 1 to the top level", () => {
    expect(level(0, 10)).toBe(0);
    expect(level(1, 10)).toBe(1);
    expect(level(5, 10)).toBe(2);
    expect(level(10, 10)).toBe(LEVELS);
    expect(level(99, 10)).toBe(LEVELS);
  });

  it("is zero without a scale", () => {
    expect(level(5, 0)).toBe(0);
    expect(level(Number.NaN, 10)).toBe(0);
  });
});

describe("moveDay", () => {
  it("moves a day up and down inside a week, and a week sideways", () => {
    expect(moveDay(8, "ArrowUp", 21)).toBe(7);
    expect(moveDay(8, "ArrowDown", 21)).toBe(9);
    expect(moveDay(8, "ArrowLeft", 21)).toBe(1);
    expect(moveDay(8, "ArrowRight", 21)).toBe(15);
  });

  it("stays put at an edge", () => {
    expect(moveDay(7, "ArrowUp", 21)).toBe(7);
    expect(moveDay(13, "ArrowDown", 21)).toBe(13);
    expect(moveDay(1, "ArrowLeft", 21)).toBe(1);
    expect(moveDay(15, "ArrowRight", 21)).toBe(15);
  });

  it("jumps along the weekday's row with Home and End", () => {
    expect(moveDay(8, "Home", 21)).toBe(1);
    expect(moveDay(8, "End", 21)).toBe(15);
    expect(moveDay(8, "End", 9)).toBe(8);
    expect(moveDay(8, "a", 21)).toBeUndefined();
  });
});

describe("dateOf", () => {
  it("counts days from the start date", () => {
    expect(dateOf("2026-02-27", 0)).toBe("2026-02-27");
    expect(dateOf("2026-02-27", 2)).toBe("2026-03-01");
  });

  it("is undefined without a usable start", () => {
    expect(dateOf(undefined, 3)).toBeUndefined();
    expect(dateOf("27/02/2026", 3)).toBeUndefined();
  });
});
