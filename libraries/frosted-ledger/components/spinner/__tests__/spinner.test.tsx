import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import spinner from "../src/index";

afterEach(cleanup);

describe("fl-spinner", () => {
  it("is a progress bar with no value, named by its label", async () => {
    const view = await mountComponent(spinner, { attrs: { label: "Loading invoices" } });
    const ring = view.query("[role=progressbar]");
    expect(ring.getAttribute("aria-label")).toBe("Loading invoices");
    expect(ring.hasAttribute("aria-valuenow")).toBe(false);
  });

  it("says Loading in the page's words without a label", async () => {
    const view = await mountComponent(spinner);
    expect(view.query("[role=progressbar]").getAttribute("aria-label")).toBe("Loading");
  });

  it("takes the site's wording", async () => {
    const view = await mountComponent(spinner, { props: { texts: { loading: "Wird geladen" } } });
    expect(view.query("[role=progressbar]").getAttribute("aria-label")).toBe("Wird geladen");
  });

  it("hides from screen readers when decorative", async () => {
    const view = await mountComponent(spinner, { props: { decorative: true } });
    expect(view.queryAll("[role=progressbar]")).toHaveLength(0);
    expect(view.query(".ring").getAttribute("aria-hidden")).toBe("true");
  });

  it("takes the library's sizes", async () => {
    const view = await mountComponent(spinner, { attrs: { size: "xl" } });
    expect(view.query(".ring").classList.contains("xl")).toBe(true);
  });
});
