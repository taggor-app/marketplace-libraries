import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import textLink from "../src/index";

afterEach(cleanup);

describe("cb-text-link", () => {
  it("is a link with its words", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Rules", link: "https://example.com/rules" },
    });
    const anchor = view.query("a");
    expect(anchor.getAttribute("href")).toBe("https://example.com/rules");
    expect(anchor.textContent).toBe("Rules");
    expect(anchor.hasAttribute("target")).toBe(false);
  });

  it("opens a new tab when asked, and says so to screen readers", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Rules", link: "https://example.com/rules", "new-tab": "" },
    });
    const anchor = view.query("a");
    expect(anchor.getAttribute("target")).toBe("_blank");
    expect(anchor.getAttribute("rel")).toBe("noopener noreferrer");
    expect(view.query(".cb-sr").textContent).toBe(" (opens in a new tab)");
  });

  it("puts its icon on the side asked", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Back", link: "/", icon: "arrow-left", "icon-side": "start" },
    });
    expect(view.query(".link").classList.contains("start")).toBe(true);
    expect(view.queryAll(".cb-icon.back")).toHaveLength(1);
  });

  it("stays plain text without an address", async () => {
    const view = await mountComponent(textLink, { attrs: { label: "Rules" } });
    expect(view.queryAll("a")).toHaveLength(0);
    expect(view.query(".link").textContent).toBe("Rules");
  });
});
