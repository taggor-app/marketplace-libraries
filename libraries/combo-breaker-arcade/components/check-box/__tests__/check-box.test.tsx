import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import checkBox from "../src/index";

afterEach(cleanup);

describe("cb-check-box", () => {
  it("is a checkbox named by its label and described by its line", async () => {
    const view = await mountComponent(checkBox, {
      attrs: { label: "Send me news", hint: "Once a month." },
    });
    const control = view.query("[role=checkbox]");
    expect(control.getAttribute("aria-checked")).toBe("false");
    expect(view.query(`#${control.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Send me news",
    );
    expect(view.query(`#${control.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "Once a month.",
    );
  });

  it("shows a hint only when the page gives one", async () => {
    const own = await mountComponent(checkBox, { attrs: { label: "Send me news" } });
    expect(own.queryAll(".hint")).toHaveLength(0);
    expect(own.query(".label").textContent).toBe("Send me news");
  });

  it("ticks on a press of the box or of its words, and emits change", async () => {
    const view = await mountComponent(checkBox);
    await view.act(() => view.query("button").click());
    expect(view.query("button").getAttribute("aria-checked")).toBe("true");
    expect(view.expectEvent("change")).toEqual({ checked: true });
    await view.act(() => view.query(".label").click());
    expect(view.expectEvent("change")).toEqual({ checked: false });
  });

  it("starts ticked with `checked`, and follows the page when it changes", async () => {
    const view = await mountComponent(checkBox, { attrs: { checked: "" } });
    expect(view.query("button").getAttribute("aria-checked")).toBe("true");
    await view.setAttribute("checked", null);
    expect(view.query("button").getAttribute("aria-checked")).toBe("false");
    expect(view.events).toHaveLength(0);
  });

  it("submits its value while ticked only", async () => {
    const view = await mountComponent(checkBox, { attrs: { value: "yes" } });
    expect(view.form?.value).toBeNull();
    await view.act(() => view.query("button").click());
    expect(view.form?.value).toBe("yes");
  });

  it("holds the form back while a required box is unticked, and says so once left", async () => {
    const view = await mountComponent(checkBox, { attrs: { required: "" } });
    expect(view.form?.validationMessage).toBe("Tick this box to continue.");
    expect(view.queryAll(".err")).toHaveLength(0);
    await view.act(() => view.query("button").dispatchEvent(new FocusEvent("blur")));
    expect(view.query("[role=alert]").textContent).toBe("Tick this box to continue.");
    await view.act(() => view.query("button").click());
    expect(view.queryAll(".err")).toHaveLength(0);
    expect(view.form?.validationMessage).toBe("");
  });

  it("shows a problem of the page, and refuses input while disabled", async () => {
    const view = await mountComponent(checkBox, {
      attrs: { error: "Accept the terms first.", disabled: "" },
    });
    expect(view.query(".err").textContent).toBe("Accept the terms first.");
    await view.act(() => view.query("button").click());
    expect(view.events).toHaveLength(0);
  });
});

describe("cb-check-box's stars", () => {
  it("fly when the box is ticked, not when it starts ticked", async () => {
    const ticked = await mountComponent(checkBox, { attrs: { checked: "" } });
    expect(ticked.queryAll(".cb-burst")).toHaveLength(0);
    await cleanup();
    const view = await mountComponent(checkBox);
    await view.act(() => view.query("button").click());
    expect(view.queryAll(".cb-burst .star").length).toBeGreaterThan(0);
  });
});
