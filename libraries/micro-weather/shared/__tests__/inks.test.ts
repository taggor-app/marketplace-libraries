import { describe, expect, it } from "vitest";

import { contrast, luminance, parseColor, type Rgba } from "../core/color";
import { waterInk } from "../weather/rain";
import { snowInks } from "../weather/snow";

const PINK: Rgba = [255, 122, 184, 1];
const read = (text: string): Rgba => {
  const color = parseColor(text);
  if (color === undefined) throw new Error(`not a color: ${text}`);
  return color;
};

describe("the inks of snow", () => {
  it("are white with cool shades when the page gives no color", () => {
    for (const light of [true, false]) {
      const inks = snowInks(light);
      expect(inks.body).toBe("#fdfeff");
      expect(inks.flake[0]?.[1]).toBe("rgba(255,255,255,1)");
    }
    // Only a light page needs the snow's upper edge outlined.
    expect(snowInks(true).edge).toBeDefined();
    expect(snowInks(false).edge).toBeUndefined();
  });

  it("take the page's color for everything, with the shading kept", () => {
    for (const light of [true, false]) {
      const inks = snowInks(light, PINK);
      const body = read(inks.body);
      // The body is the color itself, a little lighter: red leads, as in the pink given.
      expect(body[0]).toBeGreaterThan(body[2]);
      expect(body[2]).toBeGreaterThan(body[1]);
      // The foot is a deeper shade of it, the icicles a lighter one, a flake's heart lighter still.
      expect(luminance(read(inks.footLine))).toBeLessThan(luminance(body));
      expect(luminance(read(inks.icicle))).toBeGreaterThan(luminance(body));
      expect(luminance(read(inks.flake[0]![1]))).toBeGreaterThan(luminance(body));
      expect(contrast(read(inks.footLine), body)).toBeGreaterThan(1.3);
      // Every ink carries the color: none stays the blue or the white of plain snow.
      for (const text of [inks.shadow, inks.foot, inks.icicle, inks.icicleEdge, inks.drip]) {
        const color = read(text);
        expect(color[0]).toBeGreaterThan(color[1]);
      }
      // A flake fades out at its rim.
      expect(read(inks.flake[inks.flake.length - 1]![1])[3]).toBe(0);
    }
  });
});

describe("the ink of water", () => {
  it("is a blue that shows on the page, or the page's own color for it", () => {
    expect(waterInk(true)).toBe("rgba(70, 120, 185,");
    expect(waterInk(false)).toBe("rgba(190, 220, 255,");
    expect(waterInk(true, [40.4, 170, 160, 1])).toBe("rgba(40, 170, 160,");
    expect(waterInk(false, [40.4, 170, 160, 1])).toBe("rgba(40, 170, 160,");
  });
});
