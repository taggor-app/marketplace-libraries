import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { key } from "#test/events";
import numberStepper from "../src/index";

afterEach(cleanup);

describe("fl-number-stepper", () => {
  it("is a spinbutton named by its label, with its range and value", async () => {
    const view = await mountComponent(numberStepper, {
      attrs: { label: "Seats", value: "3", min: "1", max: "8", unit: "kg" },
    });
    const spin = view.query("[role=spinbutton]");
    expect(view.query(`#${spin.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe("Seats");
    expect(spin.getAttribute("aria-valuemin")).toBe("1");
    expect(spin.getAttribute("aria-valuemax")).toBe("8");
    expect(spin.getAttribute("aria-valuenow")).toBe("3");
    expect(spin.getAttribute("aria-valuetext")).toBe("3\u00a0kg");
  });

  it("names the two buttons after the label and keeps them out of the tab order", async () => {
    const view = await mountComponent(numberStepper, { attrs: { label: "Seats" } });
    const buttons = view.queryAll("button");
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Decrease Seats",
      "Increase Seats",
    ]);
    expect(buttons.map((button) => button.tabIndex)).toEqual([-1, -1]);
  });

  it("moves with the buttons and emits change", async () => {
    const view = await mountComponent(numberStepper, { attrs: { value: "2" } });
    const [minus, plus] = view.queryAll("button");
    await view.act(() => plus?.click());
    expect(view.expectEvent("change")).toEqual({ value: 3 });
    await view.act(() => minus?.click());
    await view.act(() => minus?.click());
    expect(view.expectEvent("change")).toEqual({ value: 1 });
  });

  it("moves with the keyboard, to the ends with Home and End", async () => {
    const view = await mountComponent(numberStepper, { attrs: { value: "2", max: "10" } });
    const spin = view.query("[role=spinbutton]");
    await view.act(() => key(spin, "ArrowUp"));
    expect(view.expectEvent("change")).toEqual({ value: 3 });
    await view.act(() => key(spin, "End"));
    expect(view.expectEvent("change")).toEqual({ value: 10 });
    await view.act(() => key(spin, "Home"));
    expect(view.expectEvent("change")).toEqual({ value: 1 });
  });

  it("nudges at a limit instead of changing, and marks the button", async () => {
    const view = await mountComponent(numberStepper, { attrs: { value: "1", min: "1" } });
    const [minus] = view.queryAll("button");
    expect(minus?.getAttribute("aria-disabled")).toBe("true");
    await view.act(() => minus?.click());
    expect(view.events).toHaveLength(0);
    expect(view.query(".pill").className).toContain("nudge-a");
    await view.act(() => minus?.click());
    expect(view.query(".pill").className).toContain("nudge-b");
  });

  it("snaps the starting value to the steps of the range", async () => {
    const view = await mountComponent(numberStepper, {
      attrs: { value: "7", min: "0", max: "20", step: "5" },
    });
    expect(view.query("[role=spinbutton]").getAttribute("aria-valuenow")).toBe("5");
  });

  it("follows a new value from the page without emitting", async () => {
    const view = await mountComponent(numberStepper, { attrs: { value: "2" } });
    await view.setAttribute("value", "6");
    expect(view.query("[role=spinbutton]").getAttribute("aria-valuenow")).toBe("6");
    expect(view.events).toHaveLength(0);
  });

  it("submits its number with a form", async () => {
    const view = await mountComponent(numberStepper, { attrs: { value: "2" } });
    expect(view.form?.value).toBe("2");
    await view.act(() => view.queryAll("button")[1]?.click());
    expect(view.form?.value).toBe("3");
  });

  it("keeps the label for screen readers only when compact", async () => {
    const view = await mountComponent(numberStepper, { attrs: { compact: "", label: "Quantity" } });
    expect(view.query("#label").classList.contains("fl-sr")).toBe(true);
    expect(view.query("#label").textContent).toBe("Quantity");
  });

  it("refuses input while disabled, and says so", async () => {
    const view = await mountComponent(numberStepper, { attrs: { value: "3", disabled: "" } });
    const spin = view.query("[role=spinbutton]");
    expect(spin.getAttribute("aria-disabled")).toBe("true");
    await view.act(() =>
      spin.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })),
    );
    expect(spin.getAttribute("aria-valuenow")).toBe("3");
    expect(view.events).toHaveLength(0);
  });
});
