import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import siteNav from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(button));
afterEach(cleanup);

const props = {
  links: [
    { label: "Shop", link: "/shop", current: true },
    { label: "Journal", link: "/journal" },
  ],
};

describe("nd-site-nav", () => {
  it("is a navigation with the brand, the links and the current page marked", async () => {
    const view = await mountComponent(siteNav, { attrs: { brand: "Kiln", home: "/home" }, props });
    expect(view.query("nav").getAttribute("aria-label")).toBe("Main");
    expect(view.query(".brand").textContent).toBe("Kiln");
    expect(view.query(".brand").getAttribute("href")).toBe("/home");
    const links = view.queryAll(".bar .link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/shop", "/journal"]);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual(["page", null]);
  });

  it("opens the panel of the narrow bar from the menu button, and closes it on Escape", async () => {
    const view = await mountComponent(siteNav, { attrs: { brand: "Kiln" }, props });
    const menu = view.query(".menu");
    expect(menu.getAttribute("aria-expanded")).toBe("false");
    expect(view.query(".panel .link").getAttribute("tabindex")).toBe("-1");
    await view.act(() => menu.click());
    expect(menu.getAttribute("aria-expanded")).toBe("true");
    expect(view.query(".panel").classList.contains("shut")).toBe(false);
    expect(view.query(".panel .link").hasAttribute("tabindex")).toBe(false);
    await view.act(() =>
      view
        .query("nav")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    );
    expect(menu.getAttribute("aria-expanded")).toBe("false");
  });

  it("draws the call to action as a button, and emits action on a press", async () => {
    const view = await mountComponent(siteNav, {
      attrs: { brand: "Kiln", action: "Book a visit" },
      props,
    });
    await view.act(() =>
      child(view.query(".bar"), "nd-button").shadowRoot.querySelector("button")?.click(),
    );
    expect(view.expectEvent("action")).toEqual({ pressed: true });
  });

  it("shows the logo, described by alt when there is no name", async () => {
    const view = await mountComponent(siteNav, {
      attrs: { logo: "/logo.svg", alt: "Kiln" },
      props,
    });
    expect(view.query(".brand img").getAttribute("src")).toBe("/logo.svg");
    expect(view.query(".brand img").getAttribute("alt")).toBe("Kiln");
  });

  it("draws only what the page gives", async () => {
    const empty = await mountComponent(siteNav);
    expect(empty.queryAll(".link, .menu")).toHaveLength(0);
    const preview = await mountComponent(siteNav, { props: previewProps("nd-site-nav") });
    expect(preview.queryAll(".bar .link")).toHaveLength(4);
    const own = await mountComponent(siteNav, { attrs: { brand: "Kiln" } });
    expect(own.queryAll(".link")).toHaveLength(0);
    expect(own.queryAll(".menu")).toHaveLength(0);
  });
});
