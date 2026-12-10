import { describe, expect, it } from "vitest";

import { indexOfTab, inkInsets } from "../src/tabs";

const tabs = [
  { id: "a", label: "A", text: "" },
  { id: "b", label: "B", text: "" },
];

describe("indexOfTab", () => {
  it("finds the tab by id, else the first", () => {
    expect(indexOfTab(tabs, "b")).toBe(1);
    expect(indexOfTab(tabs, "zz")).toBe(0);
    expect(indexOfTab(tabs, undefined)).toBe(0);
  });
});

describe("inkInsets", () => {
  it("measures the indicator from the tab's box inside the row", () => {
    expect(inkInsets(40, 100, 300)).toEqual({ left: 40, right: 160 });
    expect(inkInsets(-4, 100, 80)).toEqual({ left: 0, right: 0 });
  });
});
