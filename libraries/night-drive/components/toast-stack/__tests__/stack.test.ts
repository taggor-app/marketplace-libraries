import { describe, expect, it } from "vitest";

import { depths, dismissed, raised, swipeSide } from "../src/stack";
import type { Toast } from "../src/stack";

const toast = (key: number, extra: Partial<Toast> = {}): Toast => ({
  key,
  kind: "info",
  heading: `Toast ${String(key)}`,
  ...extra,
});

describe("raised", () => {
  it("puts the new toast in front of the others", () => {
    expect(raised([toast(1)], toast(2), 3).map((item) => item.key)).toEqual([2, 1]);
  });

  it("sends the oldest away once the stack is full", () => {
    const next = raised([toast(2), toast(1)], toast(3), 2);
    expect(next.map((item) => item.leaving)).toEqual([undefined, undefined, "overflow"]);
  });

  it("does not count a toast that is already leaving", () => {
    const next = raised([toast(2, { leaving: "close" }), toast(1)], toast(3), 2);
    expect(next.map((item) => item.leaving)).toEqual([undefined, "close", undefined]);
  });
});

describe("dismissed", () => {
  it("marks the toast as leaving, with the reason and the side of a swipe", () => {
    const next = dismissed([toast(2), toast(1)], 1, "swipe", -1);
    expect(next[1]).toMatchObject({ leaving: "swipe", side: -1 });
    expect(next[0]?.leaving).toBeUndefined();
  });

  it("leaves a toast that is already leaving alone", () => {
    const stack = [toast(1, { leaving: "timeout" })];
    expect(dismissed(stack, 1, "close")[0]).toBe(stack[0]);
  });
});

describe("depths", () => {
  it("counts the live toasts from the front, skipping the ones that leave", () => {
    expect(depths([toast(3), toast(2, { leaving: "close" }), toast(1)])).toEqual([0, 1, 1]);
  });
});

describe("swipeSide", () => {
  it("throws the toast away only after a long enough swipe", () => {
    expect(swipeSide(20, 300)).toBe(0);
    expect(swipeSide(120, 300)).toBe(1);
    expect(swipeSide(-120, 300)).toBe(-1);
    expect(swipeSide(40, 60)).toBe(0);
  });
});
