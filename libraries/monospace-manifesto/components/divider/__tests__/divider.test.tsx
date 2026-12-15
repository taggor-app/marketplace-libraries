import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import divider from "../src/index";

afterEach(cleanup);

describe("mm-divider", () => {
  it("is a horizontal separator with two lines and no text by default", async () => {
    const view = await mountComponent(divider);
    const rule = view.query("[role=separator]");
    expect(rule.getAttribute("aria-orientation")).toBe("horizontal");
    expect(rule.hasAttribute("aria-label")).toBe(false);
    expect(view.queryAll(".line")).toHaveLength(2);
    expect(view.queryAll(".label")).toHaveLength(0);
  });

  it("shows the page's text in the middle and is named by it", async () => {
    const view = await mountComponent(divider, { attrs: { label: "Or" } });
    expect(view.query(".label").textContent).toBe("Or");
    expect(view.query("[role=separator]").getAttribute("aria-label")).toBe("Or");
  });

  it("stands upright with orientation vertical", async () => {
    const view = await mountComponent(divider, { attrs: { orientation: "vertical" } });
    expect(view.query("[role=separator]").getAttribute("aria-orientation")).toBe("vertical");
    expect(view.query(".rule").classList.contains("vertical")).toBe(true);
  });
});
