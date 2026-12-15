import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import chip from "../src/index";

afterEach(cleanup);

describe("fl-chip", () => {
  it("is a toggle button that starts off", async () => {
    const view = await mountComponent(chip, { attrs: { label: "On sale" } });
    const control = view.query("button");
    expect(control.textContent).toBe("On sale");
    expect(control.getAttribute("aria-pressed")).toBe("false");
  });

  it("turns on and off on a press, emitting change each time", async () => {
    const view = await mountComponent(chip);
    await view.act(() => view.query("button").click());
    expect(view.query("button").getAttribute("aria-pressed")).toBe("true");
    expect(view.query("button").classList.contains("on")).toBe(true);
    await view.act(() => view.query("button").click());
    expect(view.events.map((event) => event.detail)).toEqual([
      { pressed: true },
      { pressed: false },
    ]);
  });

  it("follows `pressed` from the page without emitting", async () => {
    const view = await mountComponent(chip, { attrs: { pressed: "" } });
    expect(view.query("button").getAttribute("aria-pressed")).toBe("true");
    await view.setAttribute("pressed", null);
    expect(view.query("button").getAttribute("aria-pressed")).toBe("false");
    expect(view.events).toHaveLength(0);
  });

  it("is a plain action with `plain`: press, no state, an optional icon", async () => {
    const view = await mountComponent(chip, {
      attrs: { plain: "", icon: "clock", label: "shoes" },
    });
    const control = view.query("button");
    expect(control.hasAttribute("aria-pressed")).toBe(false);
    expect(view.queryAll(".lead .fl-icon")).toHaveLength(1);
    await view.act(() => control.click());
    expect(view.expectEvent("press")).toEqual({});
    expect(control.classList.contains("on")).toBe(false);
  });

  it("does nothing while disabled", async () => {
    const view = await mountComponent(chip, { attrs: { disabled: "" } });
    await view.act(() => view.query("button").click());
    expect(view.events).toHaveLength(0);
  });
});
