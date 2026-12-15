import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import badge from "../src/index";
import { isOver } from "../src/count";

afterEach(cleanup);

describe("isOver", () => {
  it("is true only past the most", () => {
    expect(isOver(99, 99)).toBe(false);
    expect(isOver(100, 99)).toBe(true);
  });
});

describe("cb-badge", () => {
  it("shows its label in its tone", async () => {
    const view = await mountComponent(badge, { attrs: { label: "New", tone: "good" } });
    expect(view.query(".badge").textContent).toBe("New");
    expect(view.query(".badge").classList.contains("good")).toBe(true);
  });

  it("shows a count instead of the label, and its most with a plus above it", async () => {
    const view = await mountComponent(badge, { attrs: { label: "New", count: "7" } });
    expect(view.query(".badge").textContent).toBe("7");
    await view.setAttribute("count", "1200");
    expect(view.query(".badge").textContent).toBe("99+");
    await view.setAttribute("max", "999");
    expect(view.query(".badge").textContent).toBe("999+");
  });

  it("as a dot, shows nothing and is read by its text", async () => {
    const view = await mountComponent(badge, { attrs: { count: "3", dot: "" } });
    expect(view.query(".badge").textContent).toBe("");
    expect(view.query("[role=img]").getAttribute("aria-label")).toBe("3");
  });

  it("takes the site's words for a count past its most", async () => {
    const view = await mountComponent(badge, {
      attrs: { count: "500", texts: JSON.stringify({ over: "over {max}" }) },
    });
    expect(view.query(".badge").textContent).toBe("over 99");
  });
});
