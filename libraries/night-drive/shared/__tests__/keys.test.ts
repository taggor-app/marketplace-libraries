import { describe, expect, it } from "vitest";

import { focusNth, rovingIndex, steppedIndex } from "../keys";

describe("rovingIndex", () => {
  it("moves with the arrows and wraps around", () => {
    expect(rovingIndex("ArrowRight", 0, 3)).toBe(1);
    expect(rovingIndex("ArrowDown", 2, 3)).toBe(0);
    expect(rovingIndex("ArrowLeft", 0, 3)).toBe(2);
    expect(rovingIndex("ArrowUp", 1, 3)).toBe(0);
  });

  it("jumps to the ends with Home and End", () => {
    expect(rovingIndex("Home", 2, 3)).toBe(0);
    expect(rovingIndex("End", 0, 3)).toBe(2);
  });

  it("ignores other keys and empty groups", () => {
    expect(rovingIndex("Enter", 0, 3)).toBeUndefined();
    expect(rovingIndex("ArrowRight", 0, 0)).toBeUndefined();
  });
});

describe("rovingIndex on one axis", () => {
  it("leaves the arrows of the other direction to the page", () => {
    expect(rovingIndex("ArrowRight", 0, 3, "horizontal")).toBe(1);
    expect(rovingIndex("ArrowDown", 0, 3, "horizontal")).toBeUndefined();
    expect(rovingIndex("ArrowDown", 0, 3, "vertical")).toBe(1);
    expect(rovingIndex("ArrowLeft", 0, 3, "vertical")).toBeUndefined();
    expect(rovingIndex("End", 0, 3, "vertical")).toBe(2);
  });
});

describe("steppedIndex", () => {
  it("moves one item with the arrows and stops at the ends", () => {
    expect(steppedIndex("ArrowRight", 1, 3)).toBe(2);
    expect(steppedIndex("ArrowUp", 2, 3)).toBe(2);
    expect(steppedIndex("ArrowLeft", 0, 3)).toBe(0);
    expect(steppedIndex("ArrowDown", 1, 3)).toBe(0);
  });

  it("jumps with Home and End, and by a page when one is given", () => {
    expect(steppedIndex("Home", 2, 5)).toBe(0);
    expect(steppedIndex("End", 0, 5)).toBe(4);
    expect(steppedIndex("PageUp", 3, 40, { page: 4 })).toBe(7);
    expect(steppedIndex("PageDown", 3, 40, { page: 4 })).toBe(0);
    expect(steppedIndex("PageUp", 3, 40)).toBeUndefined();
  });

  it("answers only the arrows of its axis, and no other key", () => {
    expect(steppedIndex("ArrowUp", 1, 3, { axis: "horizontal" })).toBeUndefined();
    expect(steppedIndex("ArrowRight", 1, 3, { axis: "horizontal" })).toBe(2);
    expect(steppedIndex("a", 1, 3)).toBeUndefined();
  });
});

describe("focusNth", () => {
  it("focuses the nth matching element", () => {
    const group = document.createElement("div");
    group.innerHTML = "<button>a</button><button>b</button>";
    document.body.append(group);
    focusNth(group, "button", 1);
    expect(document.activeElement?.textContent).toBe("b");
    focusNth(group, "button", 9);
    expect(document.activeElement?.textContent).toBe("b");
    group.remove();
  });
});
