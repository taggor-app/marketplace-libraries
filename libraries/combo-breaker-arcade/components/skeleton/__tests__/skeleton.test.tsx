import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import skeleton from "../src/index";

afterEach(cleanup);

describe("cb-skeleton", () => {
  it("is one line by default, hidden from screen readers", async () => {
    const view = await mountComponent(skeleton);
    expect(view.queryAll(".bone.line")).toHaveLength(1);
    expect(view.query(".root").getAttribute("aria-hidden")).toBe("true");
    expect(view.failures).toHaveLength(0);
  });

  it("draws a paragraph whose stripes march a beat apart, the last line shorter", async () => {
    const view = await mountComponent(skeleton, { attrs: { lines: "3" } });
    const lines = view.queryAll(".bone.line");
    expect(lines.map((line) => line.style.getPropertyValue("--w"))).toEqual([
      "100%",
      "100%",
      "62%",
    ]);
    expect(lines.map((line) => line.style.getPropertyValue("--i"))).toEqual(["0", "1", "2"]);
  });

  it("draws a circle of the avatar's size", async () => {
    const view = await mountComponent(skeleton, { attrs: { shape: "circle", size: "lg" } });
    expect(view.queryAll(".bone")).toHaveLength(1);
    expect(view.query(".bone").className).toBe("bone circle lg");
  });

  it("draws a block as tall as asked", async () => {
    const view = await mountComponent(skeleton, { attrs: { shape: "block", height: "200" } });
    expect(view.query(".bone.block").style.getPropertyValue("--h")).toBe("200px");
  });

  it("runs its stripes while it is on screen", async () => {
    const view = await mountComponent(skeleton);
    expect(view.query(".root").classList.contains("run")).toBe(true);
  });
});
