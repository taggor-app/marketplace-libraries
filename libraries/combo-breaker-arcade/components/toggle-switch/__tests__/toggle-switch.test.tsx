import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import toggleSwitch from "../src/index";
import { flip } from "../src/switch";
import { previewProps } from "#test/preview";

afterEach(cleanup);

describe("flip", () => {
  it("turns the switch over unless it is disabled", () => {
    expect(flip(false, false)).toBe(true);
    expect(flip(true, false)).toBe(false);
    expect(flip(true, true)).toBe(true);
  });
});

describe("cb-toggle-switch", () => {
  it("is a switch named by its label and described by its line", async () => {
    const view = await mountComponent(toggleSwitch, {
      attrs: { label: "Dark mode", hint: "Easier at night." },
    });
    const control = view.query("[role=switch]");
    expect(control.getAttribute("aria-checked")).toBe("false");
    expect(view.query(`#${control.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Dark mode",
    );
    expect(view.query(`#${control.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "Easier at night.",
    );
  });

  it("shows the page's texts, and no hint line without one", async () => {
    const view = await mountComponent(toggleSwitch, { props: previewProps("cb-toggle-switch") });
    expect(view.query(".label").textContent).toBe("Email notifications");
    expect(view.queryAll(".hint")).toHaveLength(1);
    await view.setProps({ hint: "" });
    expect(view.queryAll(".hint")).toHaveLength(0);
    expect(view.query("[role=switch]").hasAttribute("aria-describedby")).toBe(false);
  });

  it("flips on a press and emits change", async () => {
    const view = await mountComponent(toggleSwitch);
    await view.act(() => view.query("button").click());
    expect(view.query("button").getAttribute("aria-checked")).toBe("true");
    expect(view.expectEvent("change")).toEqual({ checked: true });
    await view.act(() => view.query("button").click());
    expect(view.expectEvent("change")).toEqual({ checked: false });
  });

  it("starts on with `checked`, and follows the page when it changes", async () => {
    const view = await mountComponent(toggleSwitch, { attrs: { checked: "" } });
    expect(view.query("button").getAttribute("aria-checked")).toBe("true");
    expect(view.query("button").classList.contains("on")).toBe(true);
    await view.setAttribute("checked", null);
    expect(view.query("button").getAttribute("aria-checked")).toBe("false");
    expect(view.events).toHaveLength(0);
  });

  it("refuses input while disabled", async () => {
    const view = await mountComponent(toggleSwitch, { attrs: { disabled: "" } });
    expect(view.query("button").disabled).toBe(true);
    await view.act(() => view.query("button").click());
    expect(view.events).toHaveLength(0);
  });

  it("submits `on` with a form only while it is on", async () => {
    const view = await mountComponent(toggleSwitch);
    expect(view.form?.value).toBeNull();
    await view.act(() => view.query("button").click());
    expect(view.form?.value).toBe("on");
  });

  it("applies the size", async () => {
    const view = await mountComponent(toggleSwitch, { attrs: { size: "lg" } });
    expect(view.query("button").classList.contains("lg")).toBe(true);
  });
});
