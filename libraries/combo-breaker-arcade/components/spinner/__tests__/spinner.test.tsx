import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import spinner from "../src/index";

afterEach(cleanup);

describe("cb-spinner", () => {
  it("is a progressbar with no value, named by its label", async () => {
    const view = await mountComponent(spinner, { attrs: { label: "Loading scores" } });
    const bar = view.query("[role=progressbar]");
    expect(bar.getAttribute("aria-label")).toBe("Loading scores");
    expect(bar.hasAttribute("aria-valuenow")).toBe(false);
  });

  it("says its own words without a label, in the page's language", async () => {
    const own = await mountComponent(spinner);
    expect(own.query("[role=progressbar]").getAttribute("aria-label")).toBe("Loading");
    await cleanup();
    document.documentElement.lang = "pt-BR";
    try {
      const pt = await mountComponent(spinner);
      expect(pt.query("[role=progressbar]").getAttribute("aria-label")).toBe("Carregando");
    } finally {
      document.documentElement.lang = "";
    }
  });

  it("hides from screen readers when decorative, and takes the library's sizes", async () => {
    const view = await mountComponent(spinner, { attrs: { decorative: "", size: "xl" } });
    expect(view.queryAll("[role=progressbar]")).toHaveLength(0);
    expect(view.query(".dots").getAttribute("aria-hidden")).toBe("true");
    expect(view.query(".dots").classList.contains("xl")).toBe(true);
  });
});
