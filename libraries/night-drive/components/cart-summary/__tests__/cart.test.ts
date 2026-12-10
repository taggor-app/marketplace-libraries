import { describe, expect, it } from "vitest";

import { clampQuantity, MAX_QUANTITY, totalsOf } from "../src/cart";

const items = [
  { id: "a", name: "A", price: 18, quantity: 2 },
  { id: "b", name: "B", price: 24.5, quantity: 1 },
];
const welcome = { code: "WELCOME10", percent: 10 };

describe("clampQuantity", () => {
  it("keeps a whole quantity from zero to the most a line takes", () => {
    expect(clampQuantity(3)).toBe(3);
    expect(clampQuantity(-2)).toBe(0);
    expect(clampQuantity(1000)).toBe(MAX_QUANTITY);
  });
});

describe("totalsOf", () => {
  it("adds the lines in cents, so money never drifts", () => {
    const totals = totalsOf(items, undefined, 0);
    expect(totals).toMatchObject({ units: 3, subtotal: 60.5, discount: 0, total: 60.5 });
    expect(totalsOf([{ id: "x", name: "X", price: 0.1, quantity: 3 }], undefined, 0).total).toBe(
      0.3,
    );
  });

  it("takes the discount of a code off the subtotal", () => {
    expect(totalsOf(items, welcome, 0)).toMatchObject({ discount: 6.05, total: 54.45 });
  });

  it("measures the way to free shipping against the total", () => {
    const short = totalsOf(items, undefined, 121);
    expect(short).toMatchObject({ left: 60.5, share: 0.5, free: false });
    const reached = totalsOf(items, undefined, 50);
    expect(reached).toMatchObject({ left: 0, share: 1, free: true });
  });

  it("has no threshold to reach at zero, and an empty cart is never free", () => {
    expect(totalsOf(items, undefined, 0)).toMatchObject({ left: 0, share: 1 });
    expect(totalsOf([], undefined, 0).free).toBe(false);
  });

  it("takes a fixed amount off, never more than the subtotal", () => {
    expect(totalsOf(items, { code: "FIVE", amount: 5 }, 0)).toMatchObject({
      discount: 5,
      total: 55.5,
    });
    expect(totalsOf(items, { code: "ALL", amount: 500 }, 0)).toMatchObject({
      discount: 60.5,
      total: 0,
    });
  });

  it("adds shipping and tax, and charges no shipping once the threshold is reached", () => {
    const extras = { shipping: 8, tax: 4.5 };
    expect(totalsOf(items, undefined, 0, extras)).toMatchObject({
      shipping: 8,
      tax: 4.5,
      total: 73,
    });
    expect(totalsOf(items, undefined, 50, extras)).toMatchObject({ shipping: 0, total: 65 });
    expect(totalsOf([], undefined, 0, extras)).toMatchObject({ shipping: 0, tax: 0, total: 0 });
  });
});
