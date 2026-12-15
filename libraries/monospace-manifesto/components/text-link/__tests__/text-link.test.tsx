import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import textLink from "../src/index";

afterEach(cleanup);

describe("mm-text-link", () => {
  it("is a link to the page's address, named by its label", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Pricing", link: "https://example.com/pricing" },
    });
    const anchor = view.query("a");
    expect(anchor.getAttribute("href")).toBe("https://example.com/pricing");
    expect(anchor.textContent).toBe("Pricing");
    expect(anchor.hasAttribute("target")).toBe(false);
  });

  it("opens a new tab with newTab, and says so to screen readers", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Docs", link: "https://example.com/docs", "new-tab": "" },
    });
    const anchor = view.query("a");
    expect(anchor.getAttribute("target")).toBe("_blank");
    expect(anchor.getAttribute("rel")).toBe("noopener noreferrer");
    expect(view.query("a .mm-sr").textContent).toBe(" (opens in a new tab)");
  });

  it("speaks the page's language", async () => {
    document.documentElement.lang = "pt-BR";
    try {
      const view = await mountComponent(textLink, {
        attrs: { label: "Ajuda", link: "https://example.com", "new-tab": "" },
      });
      expect(view.query("a .mm-sr").textContent).toBe(" (abre em uma nova aba)");
    } finally {
      document.documentElement.lang = "";
    }
  });

  it("draws an icon on the side it is asked for", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Next", link: "/next", icon: "arrow-right", "icon-side": "start" },
    });
    expect(view.query("a").classList.contains("start")).toBe(true);
    expect(view.queryAll("a .mm-icon.slide")).toHaveLength(1);
  });

  it("shows the address as its text without a label, and plain text without a link", async () => {
    const bare = await mountComponent(textLink, { attrs: { link: "https://example.com/" } });
    expect(bare.query("a").textContent).toBe("https://example.com/");
    await cleanup();
    const plain = await mountComponent(textLink, { attrs: { label: "Soon" } });
    expect(plain.queryAll("a")).toHaveLength(0);
    expect(plain.query(".link.plain").textContent).toBe("Soon");
  });
});
