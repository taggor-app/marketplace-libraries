import { describe, expect, it } from "vitest";

import { addDays, addMonths, clampDay, dayOf, movedDay, todayOf, weeksOf } from "../src/days";

describe("dayOf", () => {
  it("takes a real calendar date only", () => {
    expect(dayOf("2028-02-29")).toBe("2028-02-29");
    expect(dayOf(" 2026-03-09 ")).toBe("2026-03-09");
    expect(dayOf("2026-02-30")).toBeUndefined();
    expect(dayOf("09/03/2026")).toBeUndefined();
    expect(dayOf(undefined)).toBeUndefined();
  });
});

describe("addDays and addMonths", () => {
  it("cross months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("hold the day of the month, or its last day when the month is shorter", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-03-15", -1)).toBe("2026-02-15");
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
  });
});

describe("clampDay", () => {
  it("keeps a day between its bounds", () => {
    expect(clampDay("2026-03-09", "2026-03-10", undefined)).toBe("2026-03-10");
    expect(clampDay("2026-03-09", undefined, "2026-03-01")).toBe("2026-03-01");
    expect(clampDay("2026-03-09", "2026-01-01", "2026-12-31")).toBe("2026-03-09");
  });
});

describe("weeksOf", () => {
  it("gives whole weeks around the month, from the first day of the week", () => {
    const monday = weeksOf("2026-03-09", 1);
    expect(monday[0]).toEqual([
      "2026-02-23",
      "2026-02-24",
      "2026-02-25",
      "2026-02-26",
      "2026-02-27",
      "2026-02-28",
      "2026-03-01",
    ]);
    expect(monday).toHaveLength(6);
    expect(monday.at(-1)?.at(-1)).toBe("2026-04-05");
    expect(weeksOf("2026-03-09", 0)[0]?.[0]).toBe("2026-03-01");
    expect(weeksOf("2026-03-09", 0)).toHaveLength(5);
  });
});

describe("movedDay", () => {
  it("steps by day and by week, and jumps to the ends of the week", () => {
    expect(movedDay("ArrowRight", "2026-03-09", 1)).toBe("2026-03-10");
    expect(movedDay("ArrowUp", "2026-03-09", 1)).toBe("2026-03-02");
    expect(movedDay("Home", "2026-03-11", 1)).toBe("2026-03-09");
    expect(movedDay("End", "2026-03-11", 1)).toBe("2026-03-15");
    expect(movedDay("Home", "2026-03-11", 0)).toBe("2026-03-08");
  });

  it("moves a month with the page keys, a year with Shift, and ignores other keys", () => {
    expect(movedDay("PageDown", "2026-03-09", 1)).toBe("2026-04-09");
    expect(movedDay("PageUp", "2026-03-09", 1, true)).toBe("2025-03-09");
    expect(movedDay("a", "2026-03-09", 1)).toBeUndefined();
  });
});

describe("todayOf", () => {
  it("gives the local calendar day", () => {
    expect(todayOf(new Date(2026, 2, 9, 23, 30))).toBe("2026-03-09");
  });
});
