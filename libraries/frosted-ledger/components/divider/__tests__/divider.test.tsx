import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import divider from "../src/index";

afterEach(cleanup);

describe("fl-divider", () => {
  it("is a horizontal separator by default", async () => {
    const view = await mountComponent(divider);
    const rule = view.query("[role=separator]");
    expect(rule.getAttribute("aria-orientation")).toBe("horizontal");
    expect(rule.hasAttribute("aria-label")).toBe(false);
    expect(view.queryAll(".label")).toHaveLength(0);
  });

  it("shows its label in the middle and is named by it", async () => {
    const view = await mountComponent(divider, { attrs: { label: "Or" } });
    expect(view.query("[role=separator]").getAttribute("aria-label")).toBe("Or");
    expect(view.query(".label").textContent).toBe("Or");
  });

  it("stands between items of a row when vertical", async () => {
    const view = await mountComponent(divider, { attrs: { orientation: "vertical" } });
    expect(view.query("[role=separator]").getAttribute("aria-orientation")).toBe("vertical");
  });
});
