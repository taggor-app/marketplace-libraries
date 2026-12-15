import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import textLink from "../src/index";

afterEach(cleanup);

describe("fl-text-link", () => {
  it("is a link to its address, named by its text", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Pricing", link: "https://example.com/pricing" },
    });
    const link = view.query("a");
    expect(link.getAttribute("href")).toBe("https://example.com/pricing");
    expect(link.textContent).toBe("Pricing");
    expect(link.getAttribute("target")).toBeNull();
  });

  it("opens a new tab when asked, and says so to screen readers", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Docs", link: "https://example.com/docs" },
      props: { newTab: true },
    });
    const link = view.query("a");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(view.query(".fl-sr").textContent).toBe(" (opens in a new tab)");
  });

  it("shows plain text without an address, and the address without text", async () => {
    const plain = await mountComponent(textLink, { attrs: { label: "Pricing" } });
    expect(plain.queryAll("a")).toHaveLength(0);
    expect(plain.query(".link").textContent).toBe("Pricing");
    await cleanup();
    const bare = await mountComponent(textLink, { attrs: { link: "https://example.com/" } });
    expect(bare.query("a").textContent).toBe("https://example.com/");
  });

  it("draws its icon on the side asked", async () => {
    const view = await mountComponent(textLink, {
      attrs: { label: "Back", link: "/", icon: "arrow-left" },
      props: { iconSide: "start" },
    });
    expect(view.query(".link").classList.contains("start")).toBe(true);
    expect(view.queryAll("svg")).toHaveLength(1);
  });
});
