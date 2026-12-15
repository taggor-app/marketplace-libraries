import { afterEach, describe, expect, it } from "vitest";

import { Grid } from "../page/grid";
import type { Reading } from "../page/reader";
import { Relief } from "../page/relief";
import type { PageSource } from "../page/source";
import { DEFAULT_RAIN, DEFAULT_SNOW } from "../weather/settings";
import { Station } from "../stage/station";

/** A page with one shelf, 160 px wide, under open sky. */
const shelf = (): Reading => {
  const rows = Array.from({ length: 120 }, (_, r) =>
    r >= 100 && r < 110 ? `${".".repeat(20)}${"#".repeat(80)}${".".repeat(20)}` : "",
  );
  const grid = Grid.fromRows(rows, 2);
  return { grid, height: 240, relief: new Relief(grid), panes: [], covers: [], light: true };
};

/** A source that hands out one reading of the page until told to forget it. */
const fixed = (): PageSource & { read: number } => {
  let reading: Reading | undefined;
  const source = {
    read: 0,
    reading: () => {
      if (reading === undefined) {
        reading = shelf();
        source.read++;
      }
      return reading;
    },
    watch: () => () => undefined,
    forget: () => {
      reading = undefined;
    },
  };
  return source;
};

const hosts: HTMLElement[] = [];

/** A component's shadow root on the page. */
const root = (): ShadowRoot => {
  const host = document.createElement("div");
  document.body.append(host);
  hosts.push(host);
  return host.attachShadow({ mode: "open" });
};

afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
  Reflect.deleteProperty(document, "hidden");
});

/** The deepest snow on the page. */
const deepest = (stage: Station): number => Math.max(0, ...(stage.ground?.snow.depth ?? []));

describe("the station", () => {
  it("settles the page anew when a component that starts settled takes over", () => {
    const stage = new Station({ source: fixed() });
    const leave = stage.join(root());
    const falling = stage.place("snow", DEFAULT_SNOW);
    for (let frame = 0; frame < 120; frame++) stage.step(1 / 60);
    // A thin first fall lies on the shelf.
    expect(deepest(stage)).toBeGreaterThan(0);
    expect(deepest(stage)).toBeLessThan(3);
    const settled = stage.place("snow", { ...DEFAULT_SNOW, settled: true });
    falling.leave();
    stage.step(1 / 60);
    expect(deepest(stage)).toBeGreaterThan(6);
    settled.leave();
    leave();
  });

  it("lets a phenomenon taken off the page fade out, then leaves nothing of it", () => {
    const stage = new Station({ source: fixed() });
    const leave = stage.join(root());
    const raining = stage.place("rain", DEFAULT_RAIN);
    const snowing = stage.place("snow", { ...DEFAULT_SNOW, settled: true });
    for (let frame = 0; frame < 300; frame++) stage.step(1 / 60);
    expect(stage.presence.snow).toBe(1);
    expect(deepest(stage)).toBeGreaterThan(6);
    snowing.leave();
    stage.step(1 / 60);
    // Still there, on its way out.
    expect(stage.presence.snow).toBeGreaterThan(0.9);
    expect(deepest(stage)).toBeGreaterThan(0);
    for (let frame = 0; frame < 600; frame++) stage.step(1 / 60);
    expect(stage.presence.snow).toBe(0);
    expect(deepest(stage)).toBe(0);
    expect(stage.systems.snow.flakes).toHaveLength(0);
    // The rain goes on.
    expect(stage.presence.rain).toBe(1);
    raining.leave();
    leave();
  });

  it("starts on a page read afresh after the last component left", () => {
    const source = fixed();
    const stage = new Station({ source });
    const first = stage.join(root());
    const snowing = stage.place("snow", { ...DEFAULT_SNOW, settled: true });
    stage.step(1 / 60);
    expect(source.read).toBe(1);
    expect(deepest(stage)).toBeGreaterThan(6);
    snowing.leave();
    first();
    expect(stage.ground).toBeUndefined();
    expect(stage.canvas.isConnected).toBe(false);
    expect(stage.awake).toBe(false);
    const second = stage.join(root());
    stage.step(1 / 60);
    expect(source.read).toBe(2);
    // Nobody asks for snow now: none is left from before.
    expect(deepest(stage)).toBe(0);
    second();
  });

  it("asks for no frame while the tab is hidden, and picks up when it shows again", () => {
    const stage = new Station({ source: fixed() });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    const leave = stage.join(root());
    const snowing = stage.place("snow", DEFAULT_SNOW);
    stage.wake();
    expect(stage.awake).toBe(false);
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(stage.awake).toBe(true);
    snowing.leave();
    leave();
    expect(stage.awake).toBe(false);
  });

  it("gives each phenomenon its own wind", () => {
    const stage = new Station({ source: fixed() });
    const leave = stage.join(root());
    const snowing = stage.place("snow", { ...DEFAULT_SNOW, wind: 1, gusts: false });
    const raining = stage.place("rain", { ...DEFAULT_RAIN, wind: -1, gusts: false });
    for (let frame = 0; frame < 120; frame++) stage.step(1 / 60);
    const drift = (xs: readonly { x: number }[]) => {
      const before = xs.map((thing) => thing.x);
      stage.step(1 / 60);
      return xs.reduce((sum, thing, index) => sum + thing.x - before[index]!, 0) / xs.length;
    };
    // The flakes go right while the drops go left.
    expect(drift(stage.systems.snow.flakes.slice(0, 20))).toBeGreaterThan(0.5);
    expect(stage.systems.rain.drops.length).toBeGreaterThan(0);
    for (const drop of stage.systems.rain.drops) expect(drop.vx).toBeLessThan(0);
    snowing.leave();
    raining.leave();
    leave();
  });

  it("fades a phenomenon out when it is turned off, leaves nothing, and fades it back in", () => {
    const stage = new Station({ source: fixed() });
    const leave = stage.join(root());
    const raining = stage.place("rain", DEFAULT_RAIN);
    const snowing = stage.place("snow", { ...DEFAULT_SNOW, settled: true });
    for (let frame = 0; frame < 300; frame++) stage.step(1 / 60);
    expect(stage.presence.snow).toBe(1);
    expect(deepest(stage)).toBeGreaterThan(6);

    snowing.update({ ...DEFAULT_SNOW, settled: true, enabled: false });
    stage.step(1 / 60);
    // On its way out over a few seconds, not gone at once.
    expect(stage.presence.snow).toBeGreaterThan(0.9);
    expect(deepest(stage)).toBeGreaterThan(0);
    for (let frame = 0; frame < 600; frame++) stage.step(1 / 60);
    expect(stage.presence.snow).toBe(0);
    expect(deepest(stage)).toBe(0);
    expect(stage.systems.snow.flakes).toHaveLength(0);
    // The rain has its own switch.
    expect(stage.presence.rain).toBe(1);

    snowing.update({ ...DEFAULT_SNOW, settled: true, enabled: true });
    stage.step(1 / 60);
    expect(stage.presence.snow).toBeGreaterThan(0);
    expect(stage.presence.snow).toBeLessThan(0.1);
    for (let frame = 0; frame < 300; frame++) stage.step(1 / 60);
    expect(stage.presence.snow).toBe(1);
    expect(deepest(stage)).toBeGreaterThan(6);
    snowing.leave();
    raining.leave();
    leave();
  });

  it("melts what lies when snow stops settling, and keeps it falling", () => {
    const stage = new Station({ source: fixed() });
    const leave = stage.join(root());
    const snowing = stage.place("snow", { ...DEFAULT_SNOW, settled: true });
    stage.step(1 / 60);
    expect(deepest(stage)).toBeGreaterThan(6);

    snowing.update({ ...DEFAULT_SNOW, settled: true, accumulate: false });
    stage.step(1 / 60);
    // Melting over a few seconds, not gone at once.
    expect(deepest(stage)).toBeGreaterThan(0);
    for (let frame = 0; frame < 600; frame++) stage.step(1 / 60);
    expect(deepest(stage)).toBe(0);
    expect(stage.presence.snow).toBe(1);
    expect(stage.systems.snow.flakes.length).toBeGreaterThan(0);

    snowing.update({ ...DEFAULT_SNOW, settled: true, accumulate: true });
    for (let frame = 0; frame < 300; frame++) stage.step(1 / 60);
    expect(deepest(stage)).toBeGreaterThan(0);
    snowing.leave();
    leave();
  });

  it("stays off when it starts turned off", () => {
    const stage = new Station({ source: fixed() });
    const leave = stage.join(root());
    const snowing = stage.place("snow", { ...DEFAULT_SNOW, settled: true, enabled: false });
    for (let frame = 0; frame < 60; frame++) stage.step(1 / 60);
    expect(stage.presence.snow).toBe(0);
    expect(deepest(stage)).toBe(0);
    expect(stage.systems.snow.flakes).toHaveLength(0);
    snowing.leave();
    leave();
  });
});
