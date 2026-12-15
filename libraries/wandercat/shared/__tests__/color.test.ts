import { describe, expect, it } from "vitest";

import {
  contrast,
  fade,
  MIN_CONTRAST,
  SURFACE_CONTRAST,
  opaque,
  over,
  parseColor,
  standsOut,
  TRANSPARENT,
  WHITE,
  type Rgba,
} from "../core/color";

const BLACK: Rgba = [0, 0, 0, 1];
const NIGHT: Rgba = [11, 11, 18, 1];
const RED: Rgba = [229, 36, 59, 1];

describe("parseColor", () => {
  it.each([
    ["rgb(229, 36, 59)", [229, 36, 59, 1]],
    ["rgba(255, 255, 255, 0.5)", [255, 255, 255, 0.5]],
    ["rgb(10 20 30 / 25%)", [10, 20, 30, 0.25]],
    ["rgb(100%, 0%, 50%)", [255, 0, 127.5, 1]],
    ["transparent", [0, 0, 0, 0]],
    ["#fff", [255, 255, 255, 1]],
    ["#0b0b12", [11, 11, 18, 1]],
    ["#ff000080", [255, 0, 0, 128 / 255]],
    ["#f008", [255, 0, 0, 136 / 255]],
    ["color(srgb 1 0 0.5)", [255, 0, 127.5, 1]],
    ["color(srgb 0 0 0 / 0.4)", [0, 0, 0, 0.4]],
    ["  RGB(1, 2, 3)  ", [1, 2, 3, 1]],
  ])("reads %s", (text, expected) => {
    const parsed = parseColor(text);
    expect(parsed).toBeDefined();
    (parsed ?? []).forEach((value, at) => expect(value).toBeCloseTo(expected[at] ?? NaN, 5));
  });

  it.each([
    "",
    "red",
    "oklch(0.7 0.1 30)",
    "#12",
    "#12345",
    "rgb(1, 2)",
    "rgb(a, b, c)",
    "hsl(0 0% 0%)",
  ])("gives nothing for %j", (text) => expect(parseColor(text)).toBeUndefined());

  it("keeps channels and alpha in range", () => {
    expect(parseColor("rgb(300, -5, 20, 3)")).toEqual([255, 0, 20, 1]);
  });
});

describe("compositing", () => {
  it("paints an opaque color over anything as itself", () => {
    expect(over(RED, WHITE)).toEqual(RED);
  });

  it("mixes a half-transparent color with what is below", () => {
    const mixed = over([255, 255, 255, 0.5], BLACK);
    expect(mixed[0]).toBeCloseTo(127.5);
    expect(mixed[3]).toBe(1);
  });

  it("leaves nothing over nothing transparent", () => {
    expect(over(TRANSPARENT, TRANSPARENT)).toEqual(TRANSPARENT);
  });

  it("fades by opacity, and opacity stays in range", () => {
    expect(fade(RED, 0.25)[3]).toBe(0.25);
    expect(fade(RED, 4)[3]).toBe(1);
    expect(fade(RED, -1)[3]).toBe(0);
  });

  it("makes colors opaque over white, as a page's canvas is", () => {
    expect(opaque(TRANSPARENT)).toEqual(WHITE);
    expect(opaque(NIGHT)).toEqual(NIGHT);
  });
});

describe("contrast", () => {
  it("is 21 for black on white and 1 for a color on itself", () => {
    expect(contrast(BLACK, WHITE)).toBeCloseTo(21, 1);
    expect(contrast(RED, RED)).toBe(1);
  });

  it("does not depend on the order", () => {
    expect(contrast(RED, NIGHT)).toBe(contrast(NIGHT, RED));
  });
});

describe("standsOut", () => {
  it("sees a red box on a black page and a white border on it", () => {
    expect(standsOut(RED, NIGHT)).toBe(true);
    expect(standsOut(WHITE, NIGHT)).toBe(true);
  });

  it("does not see a color on itself, or something fully transparent", () => {
    expect(standsOut(NIGHT, NIGHT)).toBe(false);
    expect(standsOut(TRANSPARENT, NIGHT)).toBe(false);
  });

  it("sees a card a shade off its page as a surface (contrast 1.09), not as text", () => {
    expect(standsOut([245, 245, 247, 1], WHITE, SURFACE_CONTRAST)).toBe(true);
    expect(standsOut([245, 245, 247, 1], WHITE)).toBe(false);
    expect(standsOut([252, 252, 253, 1], WHITE, SURFACE_CONTRAST)).toBe(false);
  });

  it("does not see a red box at opacity 0.04, but sees one at 0.5", () => {
    expect(standsOut(fade(RED, 0.04), NIGHT, SURFACE_CONTRAST)).toBe(false);
    expect(standsOut(fade(RED, 0.04), NIGHT)).toBe(false);
    expect(standsOut(fade(RED, 0.5), NIGHT)).toBe(true);
  });

  it("sees a half-transparent white border on black", () => {
    expect(standsOut([255, 255, 255, 0.5], NIGHT)).toBe(true);
  });

  it("measures against an opaque backdrop even when given a transparent one", () => {
    expect(standsOut(BLACK, TRANSPARENT)).toBe(true);
    expect(standsOut(WHITE, TRANSPARENT)).toBe(false);
  });

  it("draws the line at the given contrast", () => {
    const gray: Rgba = [118, 118, 118, 1];
    expect(contrast(gray, WHITE)).toBeGreaterThan(MIN_CONTRAST);
    expect(standsOut(gray, WHITE)).toBe(true);
    expect(standsOut(gray, WHITE, 5)).toBe(false);
  });
});
