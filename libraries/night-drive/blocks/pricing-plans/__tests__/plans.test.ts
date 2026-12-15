import { describe, expect, it } from "vitest";

import { priceOf, yearlySaving } from "../src/plans";

const plan = { id: "a", name: "A", monthly: 40, yearly: 30 };

describe("priceOf", () => {
  it("gives the price of the period", () => {
    expect(priceOf(plan, "monthly")).toBe(40);
    expect(priceOf(plan, "yearly")).toBe(30);
  });
});

describe("yearlySaving", () => {
  it("is the largest whole percentage saved by the year, and says when plans differ", () => {
    expect(yearlySaving([plan, { id: "b", name: "B", monthly: 100, yearly: 90 }])).toEqual({
      most: 25,
      same: false,
    });
    expect(
      yearlySaving([
        { id: "a", name: "A", monthly: 10, yearly: 8 },
        { id: "b", name: "B", monthly: 50, yearly: 40 },
      ]),
    ).toEqual({ most: 20, same: true });
  });

  it("counts a plan that saves nothing, and leaves a free plan out", () => {
    expect(
      yearlySaving([
        { id: "a", name: "A", monthly: 10, yearly: 8 },
        { id: "b", name: "B", monthly: 10, yearly: 10 },
      ]),
    ).toEqual({ most: 20, same: false });
    expect(
      yearlySaving([
        { id: "f", name: "Free", monthly: 0, yearly: 0 },
        { id: "a", name: "A", monthly: 10, yearly: 8 },
      ]),
    ).toEqual({ most: 20, same: true });
  });

  it("is zero when no plan saves, or there are no paid plans", () => {
    expect(yearlySaving([{ id: "a", name: "A", monthly: 10, yearly: 10 }]).most).toBe(0);
    expect(yearlySaving([{ id: "f", name: "Free", monthly: 0, yearly: 0 }]).most).toBe(0);
    expect(yearlySaving([]).most).toBe(0);
  });
});
