import { describe, expect, it } from "vitest";

import {
  TA_PAINT_ROOT,
  taComparePaint,
  taHolePath,
  taPaintOrder,
  taReadPolygon,
  type TaStacked,
} from "../math/stacking";

const flow = (index: number): TaStacked => ({
  positioned: false,
  z: undefined,
  context: false,
  index,
});
const placed = (index: number, z?: number): TaStacked => ({
  positioned: true,
  z,
  context: z !== undefined,
  index,
});
const under = (a: readonly number[], b: readonly number[]) =>
  expect(taComparePaint(a, b)).toBeLessThan(0);

describe("the paint order", () => {
  it("follows the tree in the normal flow, children over their parent", () => {
    const parent = taPaintOrder(TA_PAINT_ROOT, flow(1));
    const child = taPaintOrder(parent.inside, flow(2));
    const next = taPaintOrder(TA_PAINT_ROOT, flow(3));
    under(parent.own, child.own);
    under(child.own, next.own);
  });

  it("puts a positioned box over the normal flow, even one that comes later", () => {
    const badge = taPaintOrder(TA_PAINT_ROOT, placed(1));
    const picture = taPaintOrder(TA_PAINT_ROOT, flow(2));
    under(picture.own, badge.own);
  });

  it("orders positioned boxes by z-index first and by the tree among equals", () => {
    const high = taPaintOrder(TA_PAINT_ROOT, placed(1, 5));
    const low = taPaintOrder(TA_PAINT_ROOT, placed(2, 1));
    const auto = taPaintOrder(TA_PAINT_ROOT, placed(3));
    const later = taPaintOrder(TA_PAINT_ROOT, placed(4));
    under(low.own, high.own);
    under(auto.own, low.own);
    under(auto.own, later.own);
  });

  it("puts a negative z-index under the normal flow", () => {
    const behind = taPaintOrder(TA_PAINT_ROOT, placed(9, -1));
    const text = taPaintOrder(TA_PAINT_ROOT, flow(1));
    under(behind.own, text.own);
  });

  it("keeps everything inside a stacking context between it and what comes after it", () => {
    const group = taPaintOrder(TA_PAINT_ROOT, placed(1, 1));
    const child = taPaintOrder(group.inside, placed(2, 99));
    const sunk = taPaintOrder(group.inside, placed(3, -5));
    const over = taPaintOrder(TA_PAINT_ROOT, placed(4, 2));
    under(group.own, sunk.own);
    under(sunk.own, child.own);
    under(child.own, over.own);
  });

  it("lets a positioned child of a box without a context take its place in the context above", () => {
    const wrapper = taPaintOrder(TA_PAINT_ROOT, placed(1));
    const lifted = taPaintOrder(wrapper.inside, placed(2, 3));
    const sibling = taPaintOrder(TA_PAINT_ROOT, placed(3, 2));
    const inside = taPaintOrder(wrapper.inside, flow(4));
    // The wrapper forms no context: its child's z-index of 3 competes with the sibling's 2.
    under(sibling.own, lifted.own);
    under(wrapper.own, inside.own);
    under(inside.own, sibling.own);
  });
});

describe("a polygon", () => {
  it("is read in px from percentages and lengths", () => {
    expect(taReadPolygon("polygon(0px 100%, 50% 0px, 100% 100%)", 200, 80)).toEqual([
      { x: 0, y: 80 },
      { x: 100, y: 0 },
      { x: 200, y: 80 },
    ]);
    expect(taReadPolygon("polygon(evenodd, 0% 0%, 10px 0%, 0% 10px)", 100, 100)).toHaveLength(3);
  });

  it("is nothing for any other path", () => {
    expect(taReadPolygon("circle(50%)", 10, 10)).toBeUndefined();
    expect(taReadPolygon("inset(10px)", 10, 10)).toBeUndefined();
    expect(taReadPolygon("polygon(0 0, 4px 0)", 10, 10)).toBeUndefined();
  });
});

describe("a box with a hole", () => {
  it("is the box, then the cover's outline", () => {
    expect(
      taHolePath(100, 50, {
        x: 10,
        y: 5,
        width: 20,
        height: 10,
        radii: [0, 0, 0, 0],
        polygon: undefined,
      }),
    ).toBe("M0 0H100V50H0ZM10 5H30L30 5V15L30 15H10L10 15V5L10 5Z");
  });

  it("rounds the hole as the cover is rounded", () => {
    const path = taHolePath(100, 50, {
      x: 10,
      y: 10,
      width: 20,
      height: 20,
      radii: [10, 10, 10, 10],
      polygon: undefined,
    });
    expect(path.match(/A10 10 0 0 1/g)).toHaveLength(4);
  });

  it("follows a polygon", () => {
    expect(
      taHolePath(100, 50, {
        x: 10,
        y: 10,
        width: 20,
        height: 20,
        radii: [0, 0, 0, 0],
        polygon: [
          { x: 0, y: 20 },
          { x: 10, y: 0 },
          { x: 20, y: 20 },
        ],
      }),
    ).toBe("M0 0H100V50H0ZM10 30L20 10L30 30Z");
  });
});
