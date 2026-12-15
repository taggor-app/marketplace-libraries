import { describe, expect, it } from "vitest";

import { focusNth, rovingIndex } from "../keys";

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
