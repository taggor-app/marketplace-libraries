import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { typeInto } from "#test/events";
import rangeSlider from "../src/index";

afterEach(cleanup);

/** Moves the native slider the way a drag or a key does. */
const slide = (input: HTMLInputElement, value: number) => {
  typeInto(input, String(value));
};

describe("fl-range-slider", () => {
  it("is a native slider named by its label, with its scale", async () => {
    const view = await mountComponent(rangeSlider, {
      attrs: { label: "Volume", value: "40", min: "0", max: "80", step: "10", unit: "%" },
    });
    const input = view.query("input");
    expect(input.type).toBe("range");
    expect(input.getAttribute("aria-label")).toBe("Volume");
    expect([input.min, input.max, input.step, input.value]).toEqual(["0", "80", "10", "40"]);
    expect(input.getAttribute("aria-valuetext")).toBe("40%");
    expect(view.query(".now").textContent).toBe("40%");
  });

  it("emits change when the visitor moves it, snapped to the step", async () => {
    const view = await mountComponent(rangeSlider, { attrs: { value: "40", step: "10" } });
    await view.act(() => slide(view.query("input"), 57));
    expect(view.expectEvent("change")).toEqual({ value: 60 });
    await view.act(() => slide(view.query("input"), 60));
    expect(view.events).toHaveLength(1);
  });

  it("follows a new value from the page without emitting", async () => {
    const view = await mountComponent(rangeSlider, { attrs: { value: "40" } });
    await view.setAttribute("value", "75");
    expect(view.query("input").value).toBe("75");
    expect(view.events).toHaveLength(0);
  });

  it("reads the value text it is given", async () => {
    const view = await mountComponent(rangeSlider, { attrs: { "value-text": "Growth plan" } });
    expect(view.query("input").getAttribute("aria-valuetext")).toBe("Growth plan");
  });

  it("keeps only the track when bare", async () => {
    const view = await mountComponent(rangeSlider, { attrs: { bare: "", label: "Usage" } });
    expect(view.queryAll(".head")).toHaveLength(0);
    expect(view.queryAll(".bubble")).toHaveLength(0);
    expect(view.query("input").getAttribute("aria-label")).toBe("Usage");
  });

  it("submits its number with a form", async () => {
    const view = await mountComponent(rangeSlider, { attrs: { value: "40" } });
    expect(view.form?.value).toBe("40");
    await view.act(() => slide(view.query("input"), 12));
    expect(view.form?.value).toBe("12");
  });

  it("disables its input while disabled", async () => {
    const view = await mountComponent(rangeSlider, { attrs: { disabled: "" } });
    expect((view.query("input") as HTMLInputElement).disabled).toBe(true);
  });
});
