import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { groupsOf } from "../src/groups";
import siteFooter from "../src/index";
import { previewProps } from "#test/preview";

afterEach(cleanup);

const links = [
  { label: "Mugs", link: "/mugs", group: "Shop" },
  { label: "Story", link: "/story", group: "About" },
  { label: "Plates", link: "/plates", group: "Shop" },
  { label: "Terms", link: "/terms" },
];

describe("groupsOf", () => {
  it("gathers the links by group, in the order each group first appears", () => {
    expect(groupsOf(links).map((group) => [group.heading, group.links.length])).toEqual([
      ["Shop", 2],
      ["About", 1],
      ["", 1],
    ]);
  });
});

describe("nd-site-footer", () => {
  it("draws one labelled navigation per column", async () => {
    const view = await mountComponent(siteFooter, { attrs: { brand: "Kiln" }, props: { links } });
    expect(view.queryAll("nav").map((nav) => nav.getAttribute("aria-label"))).toEqual([
      "Shop",
      "About",
      "Footer",
    ]);
    expect(view.queryAll("nav")[0]?.querySelectorAll("a")).toHaveLength(2);
    expect(view.query(".brand").textContent).toBe("Kiln");
  });

  it("puts the current year in the note", async () => {
    const view = await mountComponent(siteFooter, {
      attrs: { brand: "Kiln", note: "© {year} Kiln" },
    });
    expect(view.query(".note").textContent).toBe(`© ${String(new Date().getFullYear())} Kiln`);
  });

  it("draws only what the page gives", async () => {
    const empty = await mountComponent(siteFooter);
    expect(empty.queryAll("nav, .brand, .note")).toHaveLength(0);
    const preview = await mountComponent(siteFooter, { props: previewProps("nd-site-footer") });
    expect(preview.queryAll("nav")).toHaveLength(2);
    const own = await mountComponent(siteFooter, { attrs: { brand: "Kiln" } });
    expect(own.queryAll("nav")).toHaveLength(0);
    expect(own.queryAll(".note")).toHaveLength(0);
  });
});
