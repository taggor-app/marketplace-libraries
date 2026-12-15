import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import badge from "../src/index";
import { isOver } from "../src/count";

afterEach(cleanup);

describe("isOver", () => {
  it("is true only past the most the badge shows", () => {
    expect(isOver(99, 99)).toBe(false);
    expect(isOver(100, 99)).toBe(true);
  });
});

describe("mm-badge", () => {
  it("shows the page's label, with its tone as a class", async () => {
    const view = await mountComponent(badge, { attrs: { label: "New", tone: "accent" } });
    expect(view.query(".badge").textContent).toBe("New");
    expect(view.query(".badge").classList.contains("accent")).toBe(true);
  });

  it("shows a count instead of the label, and max with a plus above it", async () => {
    const view = await mountComponent(badge, { attrs: { label: "New", count: "7" } });
    expect(view.query(".badge").textContent).toBe("7");
    await view.setAttribute("count", "120");
    expect(view.query(".badge").textContent).toBe("99+");
    await view.setAttribute("max", "9");
    expect(view.query(".badge").textContent).toBe("9+");
  });

  it("writes counts in the page's language, and takes the site's wording", async () => {
    document.documentElement.lang = "pt-BR";
    try {
      const view = await mountComponent(badge, { attrs: { count: "1500", max: "5000" } });
      expect(view.query(".badge").textContent).toBe("1.500");
    } finally {
      document.documentElement.lang = "";
    }
    const view = await mountComponent(badge, {
      attrs: { count: "200", texts: JSON.stringify({ over: "more than {max}" }) },
    });
    expect(view.query(".badge").textContent).toBe("more than 99");
  });

  it("as a dot, shows no text and is named by it", async () => {
    const view = await mountComponent(badge, { attrs: { count: "3", dot: "" } });
    const dot = view.query(".badge");
    expect(dot.textContent).toBe("");
    expect(dot.getAttribute("role")).toBe("img");
    expect(dot.getAttribute("aria-label")).toBe("3");
  });

  it("draws an empty badge when the page gives nothing", async () => {
    const view = await mountComponent(badge);
    expect(view.query(".badge").textContent).toBe("");
    expect(view.query(".badge").hasAttribute("role")).toBe(false);
    expect(view.failures).toHaveLength(0);
  });
});
