import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import tabPanel from "../src/index";

afterEach(cleanup);

describe("nd-tab-panel", () => {
  it("is a tabpanel named after its tab, hidden until the bar shows it", async () => {
    const view = await mountComponent(tabPanel, { attrs: { label: "Details" } });
    const panel = view.query("[role=tabpanel]");
    expect(panel.getAttribute("aria-label")).toBe("Details");
    expect(panel.getAttribute("aria-hidden")).toBe("true");
    expect(panel.hasAttribute("tabindex")).toBe(false);
  });

  it("is shown, and reachable with Tab, when the bar sets it on", async () => {
    const view = await mountComponent(tabPanel, { attrs: { label: "Details", state: "on" } });
    const panel = view.query("[role=tabpanel]");
    expect(panel.classList.contains("on")).toBe(true);
    expect(panel.hasAttribute("aria-hidden")).toBe(false);
    expect(panel.getAttribute("tabindex")).toBe("0");
  });

  it("waits on the side it will slide in from", async () => {
    const view = await mountComponent(tabPanel, { attrs: { state: "before" } });
    expect(view.query("[role=tabpanel]").className).toBe("panel before");
  });
});
