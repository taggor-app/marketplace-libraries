import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import successPanel from "../src/index";

afterEach(cleanup);

describe("nd-success-panel", () => {
  it("shows a heading that can take the focus, a text and a decorative mark", async () => {
    const view = await mountComponent(successPanel, {
      attrs: { heading: "Request sent", text: "We answer within a day." },
    });
    const heading = view.query("h3");
    expect(heading.textContent).toBe("Request sent");
    expect(heading.tabIndex).toBe(-1);
    expect(view.query("p").textContent).toBe("We answer within a day.");
    expect(view.query("svg").getAttribute("aria-hidden")).toBe("true");
    expect(successPanel.manifest.delegatesFocus).toBe(true);
  });

  it("shows the page's words, and no text line without one", async () => {
    const view = await mountComponent(successPanel, {
      attrs: { heading: "All done", text: "Saved." },
    });
    expect(view.query("h3").textContent).toBe("All done");
    expect(view.queryAll("p")).toHaveLength(1);
    await view.setAttribute("text", "");
    expect(view.queryAll("p")).toHaveLength(0);
  });

  it("holds the mark back while waiting, and plays it when revealed", async () => {
    const view = await mountComponent(successPanel, { attrs: { waiting: "" } });
    expect(view.query(".root").classList.contains("held")).toBe(true);
    await view.setAttribute("waiting", null);
    expect(view.query(".root").classList.contains("held")).toBe(false);
  });

  it("draws its heading at the level the page asks for", async () => {
    const view = await mountComponent(successPanel, { attrs: { level: "2" } });
    expect(view.queryAll("h2")).toHaveLength(1);
    expect(view.queryAll("h3")).toHaveLength(0);
  });
});
