import { describe, expect, it } from "vitest";

import { inOrder, leader, shares, withVote } from "../src/tally";

describe("inOrder", () => {
  it("lines Taggor's counts up with the options, 0 for an option nobody chose", () => {
    expect(inOrder(["tea", "coffee", "water"], { coffee: 2, tea: 5 })).toEqual([5, 2, 0]);
  });

  it("ignores counts of options the poll no longer has", () => {
    expect(inOrder(["tea"], { tea: 1, juice: 9 })).toEqual([1]);
  });
});

describe("withVote", () => {
  it("adds the visitor's vote to the counts", () => {
    expect(withVote([4, 2], 2, 1)).toEqual([4, 3]);
    expect(withVote([4, 2], 2, undefined)).toEqual([4, 2]);
  });

  it("takes a missing or bad count as zero, and floors the rest", () => {
    expect(withVote([2.9, -1, Number.NaN], 4, 3)).toEqual([2, 0, 0, 1]);
  });
});

describe("shares", () => {
  it("gives whole percentages that add up to 100", () => {
    const percents = shares([1, 1, 1]);
    expect(percents.reduce((sum, value) => sum + value, 0)).toBe(100);
    expect(percents).toEqual([34, 33, 33]);
    expect(shares([3, 1])).toEqual([75, 25]);
  });

  it("is all zeros before the first vote", () => {
    expect(shares([0, 0])).toEqual([0, 0]);
  });
});

describe("leader", () => {
  it("is the first option with the most votes, or none before the first vote", () => {
    expect(leader([2, 5, 5])).toBe(1);
    expect(leader([0, 0])).toBe(-1);
  });
});
