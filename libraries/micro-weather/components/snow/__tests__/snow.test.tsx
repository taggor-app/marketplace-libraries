import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_SNOW } from "../../../shared/weather/settings";
import { station } from "../../../shared/stage/station";
import rain from "../../rain/src/index";
import snow from "../src/index";

afterEach(async () => {
  await cleanup();
});

describe("mw-snow", () => {
  it("puts snow on the page, drawn on the shared canvas that never takes the pointer", async () => {
    const view = await mountComponent(snow);
    expect(view.failures).toEqual([]);
    expect(station().seats.snow.current).toEqual(DEFAULT_SNOW);
    const canvas = view.query("canvas");
    expect(canvas.style.pointerEvents).toBe("none");
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
  });

  it("turns its props into the snow's settings", async () => {
    await mountComponent(snow, {
      attrs: {
        amount: "90",
        accumulate: "off",
        depth: "20",
        icicles: "off",
        melt: "time",
        start: "settled",
        wind: "-40",
        gusts: "off",
        enabled: "off",
        color: "#ff7ab8",
      },
    });
    expect(station().seats.snow.current).toEqual({
      amount: 0.9,
      accumulate: false,
      depth: 20,
      icicles: false,
      melt: "time",
      settled: true,
      wind: -0.4,
      gusts: false,
      enabled: false,
      color: "#ff7ab8",
    });
  });

  it("keeps its own wind, switch and color beside rain with different ones", async () => {
    await mountComponent(snow, { attrs: { wind: "60", enabled: "off" } });
    await mountComponent(rain, { attrs: { wind: "-30", color: "teal" } });
    const { seats } = station();
    expect(seats.snow.current).toMatchObject({ wind: 0.6, enabled: false, color: undefined });
    expect(seats.rain.current).toMatchObject({ wind: -0.3, enabled: true, color: "teal" });
  });

  it("turns off and on again with its switch", async () => {
    const view = await mountComponent(snow);
    expect(station().seats.snow.current?.enabled).toBe(true);
    await view.setAttribute("enabled", "off");
    expect(station().seats.snow.current?.enabled).toBe(false);
    await view.setAttribute("enabled", "on");
    expect(station().seats.snow.current?.enabled).toBe(true);
  });

  it("reads its start once", async () => {
    const view = await mountComponent(snow, { attrs: { start: "settled" } });
    await view.setAttribute("start", "falling");
    expect(station().seats.snow.current?.settled).toBe(true);
  });

  it("follows prop changes and leaves the page when it is taken away", async () => {
    const view = await mountComponent(snow);
    await view.setAttribute("depth", "30");
    expect(station().seats.snow.current?.depth).toBe(30);
    await view.unmount();
    expect(station().seats.snow.current).toBeUndefined();
    expect(station().canvas.isConnected).toBe(false);
  });

  it("steps and draws without a canvas to draw on", async () => {
    await mountComponent(snow, { attrs: { start: "settled" } });
    expect(() => station().step(1 / 60)).not.toThrow();
  });
});
