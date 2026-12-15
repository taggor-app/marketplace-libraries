import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import spinner from "../src/index";

afterEach(cleanup);

describe("mm-spinner", () => {
  it("is a progressbar with no value, named by the page's label", async () => {
    const view = await mountComponent(spinner, { attrs: { label: "Loading invoices" } });
    const bar = view.query("[role=progressbar]");
    expect(bar.getAttribute("aria-label")).toBe("Loading invoices");
    expect(bar.hasAttribute("aria-valuenow")).toBe(false);
  });

  it("says Loading by itself, in the page's language", async () => {
    const view = await mountComponent(spinner);
    expect(view.query("[role=progressbar]").getAttribute("aria-label")).toBe("Loading");
    await cleanup();
    document.documentElement.lang = "pt-BR";
    try {
      const pt = await mountComponent(spinner);
      expect(pt.query("[role=progressbar]").getAttribute("aria-label")).toBe("Carregando");
    } finally {
      document.documentElement.lang = "";
    }
  });

  it("draws its frames as hidden characters", async () => {
    const view = await mountComponent(spinner);
    expect(view.query(".mm-spin").getAttribute("aria-hidden")).toBe("true");
    expect(view.query(".mm-spin").textContent).toBe("|/-\\");
  });

  it("hides from screen readers when decorative, and takes the size", async () => {
    const view = await mountComponent(spinner, { attrs: { decorative: "", size: "xl" } });
    expect(view.queryAll("[role=progressbar]")).toHaveLength(0);
    expect(view.query(".cell").getAttribute("aria-hidden")).toBe("true");
    expect(view.query(".cell").classList.contains("xl")).toBe(true);
  });
});
