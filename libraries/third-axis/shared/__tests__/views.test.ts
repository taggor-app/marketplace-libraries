import { describe, expect, it } from "vitest";

import { TA_FRONT } from "../math/pose";
import {
  TA_VIEWS,
  taEasePose,
  taReadView,
  taFloatPose,
  taMotionTurn,
  taScrollPose,
  taScrollProgress,
  taTiltPose,
  taViewTurn,
} from "../math/views";

describe("the views", () => {
  it("face the viewer from the front", () => {
    expect(taViewTurn("front", 200, 100)).toEqual({ pitch: 0, yaw: 0 });
  });

  it("show the side they are named after", () => {
    // A positive pitch shows the bottom side, a positive yaw the left side.
    expect(taViewTurn("bottom", 200, 60).pitch).toBeGreaterThan(0);
    expect(taViewTurn("top", 200, 60).pitch).toBeLessThan(0);
    expect(taViewTurn("left", 60, 60).yaw).toBeGreaterThan(0);
    expect(taViewTurn("right", 60, 60).yaw).toBeLessThan(0);
    expect(taViewTurn("bottom", 200, 60).yaw).toBe(0);
  });

  it("show two sides at once from a corner", () => {
    const turn = taViewTurn("top-left", 80, 80);
    expect(turn.pitch).toBeLessThan(0);
    expect(turn.yaw).toBeGreaterThan(0);
  });

  it("turn a large face less than a small one", () => {
    const button = taViewTurn("bottom", 160, 48);
    const section = taViewTurn("bottom", 1100, 600);
    expect(section.pitch).toBeLessThan(button.pitch);
    expect(section.pitch).toBeGreaterThan(1);
  });

  it("turn a wide banner less than a card of the same height", () => {
    expect(taViewTurn("bottom", 1400, 300).pitch).toBeLessThan(
      taViewTurn("bottom", 300, 300).pitch,
    );
  });

  it("never turn a face past a third of a right angle", () => {
    for (const view of TA_VIEWS) {
      const turn = taViewTurn(view, 24, 24);
      expect(Math.abs(turn.pitch)).toBeLessThanOrEqual(30);
      expect(Math.abs(turn.yaw)).toBeLessThanOrEqual(30);
    }
  });
});

describe("tilt", () => {
  const turn = taMotionTurn(120, 120);

  it("rests in its view without a pointer in the middle", () => {
    expect(taTiltPose(TA_FRONT, turn, 0, 0)).toEqual(TA_FRONT);
  });

  it("sinks under the pointer", () => {
    // Pointer at the right edge: the right edge goes away (a positive yaw).
    expect(taTiltPose(TA_FRONT, turn, 1, 0).yaw).toBeGreaterThan(0);
    // Pointer at the bottom edge: the bottom edge goes away (a negative pitch).
    expect(taTiltPose(TA_FRONT, turn, 0, 1).pitch).toBeLessThan(0);
  });

  it("never turns past its range, however far the pointer", () => {
    expect(taTiltPose(TA_FRONT, turn, 9, -9)).toEqual(taTiltPose(TA_FRONT, turn, 1, -1));
  });
});

describe("scroll", () => {
  it("measures a box's way through the screen from -1 to 1", () => {
    expect(taScrollProgress(800 - 50, 100, 800)).toBe(-1);
    expect(taScrollProgress(400 - 50, 100, 800)).toBe(0);
    expect(taScrollProgress(-50, 100, 800)).toBe(1);
    expect(taScrollProgress(5000, 100, 800)).toBe(-1);
  });

  it("leans one way below the middle of the screen and the other way above it", () => {
    const turn = taMotionTurn(200, 200);
    expect(taScrollPose(TA_FRONT, turn, -1).pitch).toBeLessThan(0);
    expect(taScrollPose(TA_FRONT, turn, 1).pitch).toBeGreaterThan(0);
    expect(taScrollPose(TA_FRONT, turn, 0)).toEqual(TA_FRONT);
  });
});

describe("float", () => {
  it("stays close to its view", () => {
    const turn = taMotionTurn(200, 200);
    for (let time = 0; time < 20; time += 0.37) {
      const pose = taFloatPose(TA_FRONT, turn, time);
      expect(Math.abs(pose.pitch)).toBeLessThan(4);
      expect(Math.abs(pose.yaw)).toBeLessThan(4);
      expect(Math.abs(pose.drift)).toBeLessThanOrEqual(3.5);
    }
  });
});

describe("easing", () => {
  const target = { pitch: 10, yaw: -10, rise: 0, drift: 0 };

  it("moves toward its target and says it still moves", () => {
    const { pose, moving } = taEasePose(TA_FRONT, target, 1 / 60);
    expect(moving).toBe(true);
    expect(pose.pitch).toBeGreaterThan(0);
    expect(pose.pitch).toBeLessThan(10);
  });

  it("arrives, and then rests exactly on its target", () => {
    let pose = TA_FRONT;
    let moving = true;
    for (let frame = 0; frame < 240 && moving; frame++) {
      ({ pose, moving } = taEasePose(pose, target, 1 / 60));
    }
    expect(moving).toBe(false);
    expect(pose).toEqual(target);
  });

  it("covers the same ground in one long step as in several short ones", () => {
    const long = taEasePose(TA_FRONT, target, 0.1).pose.pitch;
    let pose = TA_FRONT;
    for (let step = 0; step < 10; step++) pose = taEasePose(pose, target, 0.01).pose;
    expect(Math.abs(long - pose.pitch)).toBeLessThan(1e-6);
  });
});

describe("a view of the page's own", () => {
  it("is read from two angles, written with a space, a comma or brackets", () => {
    expect(taReadView("20 -10")).toEqual({ across: 20, up: -10 });
    expect(taReadView("20,-10")).toEqual({ across: 20, up: -10 });
    expect(taReadView(" [ 12.5, 0 ] ")).toEqual({ across: 12.5, up: 0 });
    expect(taReadView("-8  .5")).toEqual({ across: -8, up: 0.5 });
  });

  it("is still a named view when it names one, whatever the case", () => {
    expect(taReadView("top-left")).toEqual({ name: "top-left" });
    expect(taReadView(" Front ")).toEqual({ name: "front" });
  });

  it("falls back to the default view when it is neither", () => {
    for (const text of ["", "sideways", "20", "20 10 5", "20deg 10deg", "[a, b]", "NaN 3"]) {
      expect(taReadView(text), text).toEqual({ name: "bottom" });
    }
  });

  it("is held within 60 degrees about each axis", () => {
    expect(taReadView("200 -75")).toEqual({ across: 60, up: -60 });
  });

  it("shows the right side for a positive first angle and the top for a positive second", () => {
    // Showing the right side is a negative yaw; showing the top is a negative pitch.
    expect(taViewTurn(taReadView("14 0"), 200, 200)).toEqual({ pitch: 0, yaw: -14 });
    expect(taViewTurn(taReadView("0 20"), 200, 200)).toEqual({ pitch: -20, yaw: 0 });
    expect(Math.sign(taViewTurn(taReadView("14 0"), 60, 60).yaw)).toBe(
      Math.sign(taViewTurn("right", 60, 60).yaw),
    );
    expect(Math.sign(taViewTurn(taReadView("0 20"), 60, 60).pitch)).toBe(
      Math.sign(taViewTurn("top", 60, 60).pitch),
    );
  });

  it("is taken as it is, however large the face", () => {
    expect(taViewTurn(taReadView("30 30"), 2000, 1200)).toEqual({ pitch: -30, yaw: -30 });
    expect(Math.abs(taViewTurn("top-right", 2000, 1200).yaw)).toBeLessThan(5);
  });
});
