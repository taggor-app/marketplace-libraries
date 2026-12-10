import { describe, expect, it } from "vitest";

import { placePopup } from "../popup";

const view = { width: 400, height: 600 };
const anchor = { left: 100, top: 100, width: 120, height: 40 };
const popup = { left: 0, top: 0, width: 200, height: 150 };

describe("placePopup", () => {
  it("hangs below the anchor, from its start, at the popup's own width", () => {
    expect(placePopup(anchor, popup, view)).toEqual({ x: 100, y: 146, width: 200, side: "below" });
  });

  it("takes the anchor's width when asked", () => {
    expect(placePopup(anchor, popup, view, { match: true }).width).toBe(120);
  });

  it("goes above when there is no room below and more above", () => {
    const low = { ...anchor, top: 500 };
    expect(placePopup(low, popup, view)).toMatchObject({ y: 344, side: "above" });
  });

  it("aligns to the end and to the center, and mirrors under right to left", () => {
    expect(placePopup(anchor, popup, view, { align: "end" }).x).toBe(20);
    expect(placePopup(anchor, popup, view, { align: "center" }).x).toBe(60);
    expect(placePopup(anchor, popup, view, { rtl: true }).x).toBe(20);
  });

  it("stays inside the window", () => {
    expect(placePopup({ ...anchor, left: 350 }, popup, view).x).toBe(192);
    expect(placePopup({ ...anchor, left: -50 }, popup, view).x).toBe(8);
  });

  it("starts above when asked, and falls below without room", () => {
    expect(placePopup(anchor, { ...popup, height: 60 }, view, { side: "above" }).side).toBe(
      "above",
    );
    expect(placePopup({ ...anchor, top: 20 }, popup, view, { side: "above" }).side).toBe("below");
  });

  it("sits beside the anchor, centered on it, before or after it in the reading direction", () => {
    const wide = { width: 900, height: 600 };
    const middle = { left: 400, top: 200, width: 100, height: 40 };
    const tip = { left: 0, top: 0, width: 200, height: 60 };
    expect(placePopup(middle, tip, wide, { side: "start", gap: 8 })).toEqual({
      x: 192,
      y: 190,
      width: 200,
      side: "left",
    });
    expect(placePopup(middle, tip, wide, { side: "end", gap: 8 })).toMatchObject({
      x: 508,
      side: "right",
    });
    expect(placePopup(middle, tip, wide, { side: "start", rtl: true }).side).toBe("right");
    expect(placePopup(middle, tip, wide, { side: "end", rtl: true }).side).toBe("left");
  });

  it("takes the other side without room, and goes above when neither side has room", () => {
    const wide = { width: 900, height: 600 };
    const tip = { left: 0, top: 0, width: 200, height: 60 };
    expect(
      placePopup({ left: 20, top: 200, width: 100, height: 40 }, tip, wide, { side: "start" }),
    ).toMatchObject({ side: "right" });
    expect(
      placePopup({ left: 780, top: 200, width: 100, height: 40 }, tip, wide, { side: "end" }),
    ).toMatchObject({ side: "left" });
    expect(
      placePopup({ left: 150, top: 200, width: 100, height: 40 }, tip, view, { side: "start" }),
    ).toMatchObject({ side: "above" });
  });

  it("keeps a side popup inside the window from top to bottom", () => {
    const wide = { width: 900, height: 600 };
    const tip = { left: 0, top: 0, width: 200, height: 60 };
    expect(
      placePopup({ left: 400, top: 0, width: 100, height: 20 }, tip, wide, { side: "end" }).y,
    ).toBe(8);
  });
});
