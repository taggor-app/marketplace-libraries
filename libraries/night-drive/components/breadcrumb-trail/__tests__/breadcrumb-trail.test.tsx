import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import breadcrumbTrail from "../src/index";

afterEach(cleanup);

const props = {
  items: [
    { label: "Home", link: "/" },
    { label: "Shop", link: "/shop" },
    { label: "Mugs", link: "/shop/mugs" },
  ],
};

describe("nd-breadcrumb-trail", () => {
  it("is a navigation with one link per step, and the last step as the current page", async () => {
    const view = await mountComponent(breadcrumbTrail, {
      attrs: { texts: JSON.stringify({ label: "You are here" }) },
      props,
    });
    expect(view.query("nav").getAttribute("aria-label")).toBe("You are here");
    expect(view.queryAll("a").map((link) => link.getAttribute("href"))).toEqual(["/", "/shop"]);
    const here = view.query("[aria-current=page]");
    expect(here.textContent).toBe("Mugs");
    expect(here.tagName).toBe("SPAN");
  });

  it("puts a chevron before every step but the first", async () => {
    const view = await mountComponent(breadcrumbTrail, { props });
    expect(view.queryAll("li").map((item) => item.querySelectorAll("svg").length)).toEqual([
      0, 1, 1,
    ]);
  });

  it("shows a step without a link as text", async () => {
    const view = await mountComponent(breadcrumbTrail, {
      props: { items: [{ label: "Home" }, { label: "Shop", link: "/shop" }, { label: "Mugs" }] },
    });
    expect(view.queryAll("a")).toHaveLength(1);
    expect(view.queryAll("[aria-current]")).toHaveLength(1);
  });
});
