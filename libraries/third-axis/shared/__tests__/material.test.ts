import { describe, expect, it } from "vitest";

import {
  TA_FINISHES,
  TA_LIGHT,
  TA_MATERIALS,
  taFaceLight,
  taLightFrom,
  taReadLight,
  taShadowLight,
  taVividness,
} from "../math/material";
import { taRotation } from "../math/pose";

describe("the light", () => {
  it("comes from above, a little from the left, in front", () => {
    expect(TA_LIGHT.y).toBeLessThan(0);
    expect(TA_LIGHT.x).toBeLessThan(0);
    expect(TA_LIGHT.z).toBeGreaterThan(0);
    expect(Math.hypot(TA_LIGHT.x, TA_LIGHT.y, TA_LIGHT.z)).toBeCloseTo(1);
  });

  it("neither brightens nor dims a face that looks at the viewer", () => {
    expect(taFaceLight(taRotation(0, 0)).gain).toBeCloseTo(0);
  });

  it("brightens a face turned toward it and dims one turned away", () => {
    // A positive pitch tips the face up, toward a light from above.
    expect(taFaceLight(taRotation(25, 0)).gain).toBeGreaterThan(0);
    expect(taFaceLight(taRotation(-25, 0)).gain).toBeLessThan(0);
  });

  it("has a finish for every material", () => {
    for (const material of TA_MATERIALS) expect(TA_FINISHES[material].bevel).toBeGreaterThan(0);
  });
});

describe("how vivid a color is", () => {
  it("is nothing for grays and dark colors, and high for bright saturated ones", () => {
    expect(taVividness(128, 128, 128)).toBe(0);
    expect(taVividness(255, 255, 255)).toBe(0);
    expect(taVividness(0, 0, 0)).toBe(0);
    expect(taVividness(40, 8, 8)).toBeLessThan(0.2);
    expect(taVividness(240, 118, 58)).toBeGreaterThan(0.6);
  });
});

describe("a light of the page's own", () => {
  it("follows the convention of a view: sideways first (positive from the right), then up", () => {
    expect(taLightFrom(40, 0).x).toBeGreaterThan(0);
    expect(taLightFrom(-40, 0).x).toBeLessThan(0);
    // Up is toward the top of the page, where y is negative.
    expect(taLightFrom(0, 40).y).toBeLessThan(0);
    expect(taLightFrom(0, -40).y).toBeGreaterThan(0);
    expect(taLightFrom(0, 0)).toEqual({ x: 0, y: 0, z: 1 });
  });

  it("always shines from in front, however far it is asked to stand to a side", () => {
    const light = taLightFrom(200, -200);
    expect(light.z).toBeGreaterThan(0);
    expect(Math.hypot(light.x, light.y, light.z)).toBeCloseTo(1);
    expect(light).toEqual(taLightFrom(80, -80));
  });

  it("is read from the two variables, each keeping its default when it is not a number", () => {
    expect(taReadLight("", "")).toEqual(TA_LIGHT);
    expect(taReadLight(" 30 ", "-45")).toEqual(taLightFrom(30, -45));
    expect(taReadLight("30deg", "-45deg")).toEqual(taLightFrom(30, -45));
    expect(taReadLight("left", "calc(1 + 2)")).toEqual(TA_LIGHT);
    expect(taReadLight("12", "above").x).toBeCloseTo(taLightFrom(12, 39).x);
    expect(taReadLight("12", "above").y).toBeCloseTo(TA_LIGHT.y, 1);
  });

  it("shades a turned face the opposite way from below as from above", () => {
    // A face tipped up, as in the bottom view.
    const tipped = taRotation(25, 0);
    expect(taFaceLight(tipped, taLightFrom(0, 45)).gain).toBeGreaterThan(0);
    expect(taFaceLight(tipped, taLightFrom(0, -45)).gain).toBeLessThan(0);
    expect(taFaceLight(tipped, taLightFrom(0, 45)).y).toBeLessThan(0);
    expect(taFaceLight(tipped, taLightFrom(0, -45)).y).toBeGreaterThan(0);
  });

  it("throws shadows away from itself, steeper than it shines", () => {
    const light = taLightFrom(-60, 0);
    const shadow = taShadowLight(light);
    expect(Math.sign(shadow.x)).toBe(Math.sign(light.x));
    expect(Math.abs(shadow.x)).toBeLessThan(Math.abs(light.x));
    expect(shadow.z).toBeGreaterThan(light.z);
  });
});
