import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import countdownTimer from "../src/index";

afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

type View = Awaited<ReturnType<typeof mountComponent<typeof countdownTimer>>>;
const digits = (view: View) =>
  view.queryAll(".unit").map((unit) => unit.querySelector(".name")?.textContent);
/** An ISO moment some seconds from the fake clock's now. */
const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();

describe("nd-countdown-timer", () => {
  it("stands at zero until the page gives a moment, and never ends", async () => {
    const view = await mountComponent(countdownTimer);
    expect(view.queryAll("[role=timer]")).toHaveLength(1);
    expect(view.queryAll(".row.ended")).toHaveLength(0);
    expect(view.events).toHaveLength(0);
    expect(view.failures).toHaveLength(0);
  });

  it("is a timer read to the minute, with a tile per unit", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.UTC(2027, 0, 1) });
    const view = await mountComponent(countdownTimer, {
      attrs: { until: inSeconds((2 * 24 + 3) * 3600 + 4 * 60 + 5) },
    });
    expect(view.query("[role=timer]").getAttribute("aria-label")).toBe(
      "Time left: 2 days, 3 hours, 4 minutes",
    );
    expect(digits(view)).toEqual(["days", "hours", "minutes", "seconds"]);
  });

  it("leaves out the days when there are none from the start, and names each tile by its count", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.UTC(2027, 0, 1) });
    const view = await mountComponent(countdownTimer, { attrs: { until: inSeconds(90) } });
    expect(digits(view)).toEqual(["hours", "minute", "seconds"]);
    expect(view.query("[role=timer]").getAttribute("aria-label")).toBe("Time left: 1 minute");
  });

  it("ticks down, then lights up and emits end when the moment comes", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.UTC(2027, 0, 1) });
    const view = await mountComponent(countdownTimer, { attrs: { until: inSeconds(2) } });
    expect(view.events).toHaveLength(0);
    await view.act(() => vi.advanceTimersByTime(2100));
    expect(view.query(".row").classList.contains("ended")).toBe(true);
    expect(view.query("[role=timer]").getAttribute("aria-label")).toBe("Time is up");
    expect(view.expectEvent("end")).toEqual({});
  });

  it("emits end even off screen, where it does not tick", async () => {
    // An observer that never reports: the timer is never on screen.
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
      },
    );
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.UTC(2027, 0, 1) });
    const view = await mountComponent(countdownTimer, { attrs: { until: inSeconds(3) } });
    await view.act(() => vi.advanceTimersByTime(3100));
    expect(view.expectEvent("end")).toEqual({});
  });

  it("does not emit end for a moment already past", async () => {
    const view = await mountComponent(countdownTimer, {
      attrs: { until: "2020-01-01T00:00:00Z" },
    });
    await view.act();
    expect(view.query(".row").classList.contains("ended")).toBe(true);
    expect(view.events).toHaveLength(0);
  });
});
