import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import featureGrid from "../src/index";

afterEach(cleanup);

const props = {
  items: [
    { title: "Sync", text: "Every device, at once.", glyph: "globe" as const, link: "/sync" },
    { title: "Backups" },
  ],
};

describe("nd-feature-grid", () => {
  it("draws one tile per feature, with a heading at the level asked", async () => {
    const view = await mountComponent(featureGrid, { attrs: { level: "2" }, props });
    expect(view.queryAll("li")).toHaveLength(2);
    expect(view.queryAll("h2").map((heading) => heading.textContent)).toEqual(["Sync", "Backups"]);
    expect(view.queryAll(".text").map((text) => text.textContent)).toEqual([
      "Every device, at once.",
    ]);
  });

  it("links a tile that has a link, named after its feature", async () => {
    const view = await mountComponent(featureGrid, {
      attrs: { texts: JSON.stringify({ more: "Read on" }) },
      props,
    });
    const links = view.queryAll("a");
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toBe("/sync");
    expect(links[0]?.getAttribute("aria-label")).toBe("Read on: Sync");
  });

  it("uses at most the columns asked", async () => {
    const view = await mountComponent(featureGrid, { attrs: { columns: "2" }, props });
    expect(view.query(".grid").getAttribute("style")).toContain("--cols: 2");
  });
});
