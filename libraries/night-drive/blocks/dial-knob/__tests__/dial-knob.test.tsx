import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { key } from "#test/events";
import { reduceMotion } from "#test/motion";
import dialKnob from "../src/index";

afterEach(cleanup);

describe("nd-dial-knob", () => {
  it("is a slider named by its label, with its range and a readable value", async () => {
    const view = await mountComponent(dialKnob, {
      attrs: { label: "Volume", value: "30", min: "0", max: "50", step: "1", unit: "dB" },
    });
    const slider = view.query("[role=slider]");
    expect(slider.getAttribute("aria-label")).toBe("Volume");
    expect(slider.getAttribute("aria-valuemin")).toBe("0");
    expect(slider.getAttribute("aria-valuemax")).toBe("50");
    expect(slider.getAttribute("aria-valuenow")).toBe("30");
    expect(slider.getAttribute("aria-valuetext")).toBe("30\u00a0dB");
    expect(slider.tabIndex).toBe(0);
  });

  it("turns with the slider keys and emits change", async () => {
    const view = await mountComponent(dialKnob, {
      attrs: { value: "30", min: "0", max: "100", step: "5" },
    });
    const slider = view.query("[role=slider]");
    await view.act(() => key(slider, "ArrowUp"));
    expect(view.expectEvent("change")).toEqual({ value: 35 });
    await view.act(() => key(slider, "Home"));
    expect(view.expectEvent("change")).toEqual({ value: 0 });
    await view.act(() => key(slider, "Home"));
    expect(view.events).toHaveLength(2);
  });

  it("points the notch at the share of the scale", async () => {
    reduceMotion();
    const view = await mountComponent(dialKnob, { attrs: { value: "50", min: "0", max: "100" } });
    expect(view.query(".root").style.getPropertyValue("--turn")).toBe("135.00deg");
  });

  it("starts as a plain 0 to 100 level at 0 when the page sets nothing", async () => {
    const view = await mountComponent(dialKnob, { attrs: { label: "Volume" } });
    const slider = view.query("[role=slider]");
    expect(slider.getAttribute("aria-label")).toBe("Volume");
    expect(slider.getAttribute("aria-valuemin")).toBe("0");
    expect(slider.getAttribute("aria-valuemax")).toBe("100");
    expect(slider.getAttribute("aria-valuenow")).toBe("0");
  });

  it("follows a new value from the page without emitting", async () => {
    const view = await mountComponent(dialKnob, { attrs: { value: "30", min: "0", max: "100" } });
    await view.setAttribute("value", "60");
    expect(view.query("[role=slider]").getAttribute("aria-valuenow")).toBe("60");
    expect(view.events).toHaveLength(0);
  });

  it("submits its number with a form", async () => {
    const view = await mountComponent(dialKnob, {
      attrs: { value: "30", min: "0", max: "100", step: "5" },
    });
    expect(view.form?.value).toBe("30");
    await view.act(() => key(view.query("[role=slider]"), "ArrowDown"));
    expect(view.form?.value).toBe("25");
  });

  it("refuses input while disabled, and says so", async () => {
    const view = await mountComponent(dialKnob, { attrs: { value: "30", disabled: "" } });
    const slider = view.query("[role=slider]");
    expect(slider.getAttribute("aria-disabled")).toBe("true");
    await view.act(() =>
      slider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })),
    );
    expect(slider.getAttribute("aria-valuenow")).toBe("30");
    expect(view.events).toHaveLength(0);
  });
});
