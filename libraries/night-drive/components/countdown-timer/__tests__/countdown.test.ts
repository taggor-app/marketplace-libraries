import { describe, expect, it } from "vitest";

import { endOf, leftUntil, nextTick } from "../src/countdown";

describe("endOf", () => {
  it("reads an ISO date and time, and nothing else", () => {
    expect(endOf("2027-03-01T09:00:00-03:00")).toBe(Date.UTC(2027, 2, 1, 12));
    expect(endOf("soon")).toBeUndefined();
    expect(endOf(" ")).toBeUndefined();
    expect(endOf(undefined)).toBeUndefined();
  });
});

describe("leftUntil", () => {
  it("splits what is left into days, hours, minutes and seconds", () => {
    const left = leftUntil(((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000, 0);
    expect(left).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5, ended: false });
  });

  it("keeps the last second until it is over, then rests at zero", () => {
    expect(leftUntil(1000, 400)).toMatchObject({ seconds: 1, ended: false });
    expect(leftUntil(1000, 1000)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      ended: true,
    });
    expect(leftUntil(1000, 9000).ended).toBe(true);
  });
});

describe("nextTick", () => {
  it("waits until the next whole second of the countdown", () => {
    expect(nextTick(10_000, 9_250)).toBe(750);
    expect(nextTick(10_000, 9_000)).toBe(1000);
  });
});
