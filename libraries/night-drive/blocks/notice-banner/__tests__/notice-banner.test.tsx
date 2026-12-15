import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import iconButton from "../../../pieces/icon-button/src/index";
import noticeBanner from "../src/index";

beforeAll(() => registerChildren(iconButton));
afterEach(cleanup);

describe("nd-notice-banner", () => {
  it("announces a plain message politely and an urgent one at once", async () => {
    const info = await mountComponent(noticeBanner, { attrs: { heading: "Saved" } });
    expect(info.query(".banner").getAttribute("role")).toBe("status");
    const danger = await mountComponent(noticeBanner, {
      attrs: { heading: "Payment failed", tone: "danger" },
    });
    expect(danger.query(".banner").getAttribute("role")).toBe("alert");
    expect(danger.query(".root").classList.contains("danger")).toBe(true);
  });

  it("shows only what the page gives", async () => {
    const view = await mountComponent(noticeBanner, { attrs: { text: "Back at 3 pm." } });
    expect(view.queryAll(".h")).toHaveLength(0);
    expect(view.query(".text").textContent).toBe("Back at 3 pm.");
    expect(view.queryAll(".act")).toHaveLength(0);
    expect(view.queryAll("nd-icon-button")).toHaveLength(0);
  });

  it("draws its action as a button or as a link, and emits action", async () => {
    const view = await mountComponent(noticeBanner, { attrs: { heading: "Update", action: "Go" } });
    expect(view.query(".act").tagName).toBe("BUTTON");
    await view.act(() => view.query(".act").click());
    expect(view.expectEvent("action")).toEqual({ pressed: true });
    await view.setAttribute("action-link", "/update");
    expect(view.query(".act").getAttribute("href")).toBe("/update");
  });

  it("folds away from its close control, and emits dismiss", async () => {
    const view = await mountComponent(noticeBanner, {
      attrs: { heading: "Update", dismissible: "" },
    });
    const close = child(view.shadowRoot, "nd-icon-button").shadowRoot.querySelector("button");
    expect(close?.getAttribute("aria-label")).toBe("Dismiss");
    await view.act(() => close?.click());
    expect(view.expectEvent("dismiss")).toEqual({ dismissed: true });
    expect(view.query(".nd-fold").classList.contains("shut")).toBe(true);
  });
});
