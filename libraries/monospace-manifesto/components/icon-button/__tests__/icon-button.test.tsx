import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { ICON_PATHS } from "../../../shared/icons";
import iconButton from "../src/index";

afterEach(cleanup);

describe("mm-icon-button", () => {
  it("is a button named by its label, with the icon hidden from screen readers", async () => {
    const view = await mountComponent(iconButton, { attrs: { icon: "close", label: "Dismiss" } });
    const control = view.query("button");
    expect(control.getAttribute("aria-label")).toBe("Dismiss");
    expect(control.title).toBe("Dismiss");
    expect(view.query("svg").getAttribute("aria-hidden")).toBe("true");
    expect(view.query("path").getAttribute("d")).toBe(ICON_PATHS.close);
  });

  it("is named by the page's label", async () => {
    const view = await mountComponent(iconButton, { attrs: { label: "Close" } });
    expect(view.query("button").getAttribute("aria-label")).toBe("Close");
  });

  it("emits press on a click", async () => {
    const view = await mountComponent(iconButton);
    await view.act(() => view.query("button").click());
    expect(view.expectEvent("press")).toEqual({});
  });

  it("does not press while disabled, yet stays focusable and says so", async () => {
    const view = await mountComponent(iconButton, { attrs: { disabled: "" } });
    const control = view.query("button");
    expect(control.disabled).toBe(false);
    expect(control.getAttribute("aria-disabled")).toBe("true");
    await view.act(() => control.click());
    expect(view.events).toHaveLength(0);
  });

  it("applies the variant and the size", async () => {
    const view = await mountComponent(iconButton, { attrs: { variant: "raised", size: "sm" } });
    expect(view.query("button").className).toBe("btn raised sm turn");
  });

  it("declares that focusing the element focuses its button", () => {
    // happy-dom does not apply `delegatesFocus`, so the declaration is what a test can read.
    expect(iconButton.manifest.delegatesFocus).toBe(true);
  });

  it("is a link with `link`, with the same name", async () => {
    const view = await mountComponent(iconButton, {
      attrs: { link: "https://example.com/next", label: "Next page" },
    });
    const anchor = view.query("a");
    expect(anchor.getAttribute("href")).toBe("https://example.com/next");
    expect(anchor.getAttribute("aria-label")).toBe("Next page");
  });
});
