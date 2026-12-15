import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_RAIN } from "../../../shared/weather/settings";
import { station } from "../../../shared/stage/station";
import rain from "../src/index";

afterEach(async () => {
  await cleanup();
});

describe("mw-rain", () => {
  it("puts rain on the page with its defaults", async () => {
    const view = await mountComponent(rain);
    expect(view.failures).toEqual([]);
    expect(station().seats.rain.current).toEqual(DEFAULT_RAIN);
    expect(view.query("canvas").style.pointerEvents).toBe("none");
  });

  it("turns its props into the rain's settings", async () => {
    await mountComponent(rain, {
      attrs: {
        amount: "30",
        drip: "off",
        puddles: "off",
        beads: "off",
        wind: "25",
        gusts: "off",
        enabled: "off",
        color: "rgb(40 170 160)",
      },
    });
    expect(station().seats.rain.current).toEqual({
      amount: 0.3,
      drip: false,
      puddles: false,
      beads: false,
      storm: false,
      wind: 0.25,
      gusts: false,
      enabled: false,
      color: "rgb(40 170 160)",
    });
  });

  it("comes as a storm when asked", async () => {
    await mountComponent(rain, { attrs: { storm: "" } });
    expect(station().seats.rain.current?.storm).toBe(true);
  });

  it("steps and draws without a canvas to draw on", async () => {
    await mountComponent(rain);
    expect(() => station().step(1 / 60)).not.toThrow();
  });
});
