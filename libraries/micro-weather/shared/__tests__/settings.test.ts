import { describe, expect, it } from "vitest";

import { Seats } from "../weather/settings";
import { boltPath, flashLevel } from "../weather/storm";
import { seeded } from "../core/random";

describe("Seats", () => {
  it("puts the last seat's settings in force, and the one before back when it leaves", () => {
    let told = 0;
    const seats = new Seats<{ amount: number }>(() => told++);
    expect(seats.current).toBeUndefined();
    const first = seats.seat({ amount: 1 });
    const second = seats.seat({ amount: 2 });
    expect(seats.current?.amount).toBe(2);
    first.update({ amount: 3 });
    expect(seats.current?.amount).toBe(2);
    second.leave();
    expect(seats.current?.amount).toBe(3);
    first.leave();
    expect(seats.current).toBeUndefined();
    expect(told).toBe(5);
  });

  it("tells which seat is in force, each with a number of its own", () => {
    const seats = new Seats<{ amount: number }>();
    expect(seats.seated).toBe(-1);
    const first = seats.seat({ amount: 1 });
    const one = seats.seated;
    const second = seats.seat({ amount: 2 });
    expect(seats.seated).not.toBe(one);
    second.leave();
    expect(seats.seated).toBe(one);
    first.update({ amount: 5 });
    expect(seats.seated).toBe(one);
    first.leave();
    expect(seats.seated).toBe(-1);
  });
});

describe("lightning", () => {
  it("flashes at each pulse and fades fast, never lit before the first", () => {
    const pulses = [0, 0.4];
    expect(flashLevel(pulses, -0.1)).toBe(0);
    expect(flashLevel(pulses, 0)).toBe(1);
    expect(flashLevel(pulses, 0.3)).toBeLessThan(0.05);
    expect(flashLevel(pulses, 0.4)).toBe(1);
  });

  it("forks a bolt down from the top to the depth asked", () => {
    const path = boltPath(seeded(3), 100, 0, 300);
    expect(path[0]).toBe(100);
    expect(path[1]).toBe(0);
    expect(path.at(-1)).toBe(300);
    for (let k = 3; k < path.length; k += 2) expect(path[k]!).toBeGreaterThan(path[k - 2]!);
  });
});
