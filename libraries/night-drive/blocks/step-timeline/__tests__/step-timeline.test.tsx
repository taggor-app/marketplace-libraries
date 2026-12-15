import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { key } from "#test/events";
import stepTimeline from "../src/index";
import { previewProps } from "#test/preview";

afterEach(cleanup);

const steps = [
  { id: "cart", heading: "Cart" },
  { id: "pay", heading: "Payment", text: "Card or transfer." },
  { id: "done", heading: "Done" },
];
const states = (items: HTMLElement[]) => items.map((item) => item.className);

describe("nd-step-timeline", () => {
  it("is an ordered list, the current step marked, named only by the page", async () => {
    const view = await mountComponent(stepTimeline, { attrs: { current: "2" }, props: { steps } });
    expect(view.query("ol").hasAttribute("aria-label")).toBe(false);
    await view.setAttribute("label", "Your order");
    expect(view.query("ol").getAttribute("aria-label")).toBe("Your order");
    const buttons = view.queryAll("li .step");
    expect(buttons).toHaveLength(3);
    expect(buttons.map((button) => button.getAttribute("aria-current"))).toEqual([
      null,
      "step",
      null,
    ]);
    expect(states(view.queryAll("li"))).toEqual(["item done", "item current", "item upcoming"]);
  });

  it("reads each step with its position and state", async () => {
    const view = await mountComponent(stepTimeline, { attrs: { current: "2" }, props: { steps } });
    expect(view.queryAll("li .nd-sr").map((text) => text.textContent)).toEqual([
      "Step 1 of 3, completed:",
      "Step 2 of 3, in progress:",
      "Step 3 of 3, not started:",
    ]);
    expect(view.queryAll("li .text").map((text) => text.textContent)).toEqual([
      "Card or transfer.",
    ]);
  });

  it("marks every step done one past the last", async () => {
    const view = await mountComponent(stepTimeline, { attrs: { current: "4" }, props: { steps } });
    expect(states(view.queryAll("li"))).toEqual(["item done", "item done", "item done"]);
  });

  it("makes a pressed step the current one and emits change", async () => {
    const view = await mountComponent(stepTimeline, {
      attrs: { interactive: "", current: "1" },
      props: { steps },
    });
    await view.act(() => view.queryAll("li button")[2]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "done", step: 3 });
    expect(states(view.queryAll("li"))).toEqual(["item done", "item done", "item current"]);
    await view.act(() => view.queryAll("li button")[2]?.click());
    expect(view.events).toHaveLength(1);
  });

  it("draws on from the step that was current, never from the start again", async () => {
    const view = await mountComponent(stepTimeline, {
      attrs: { interactive: "", current: "2" },
      props: { steps },
    });
    const root = () => view.query(".root");
    expect(root().style.getPropertyValue("--from")).toBe("0");
    expect(root().classList.contains("moved")).toBe(false);
    await view.act(() => view.queryAll("li button")[2]?.click());
    expect(root().style.getPropertyValue("--from")).toBe("1");
    expect(root().classList.contains("moved")).toBe(true);
    await view.act(() => view.queryAll("li button")[0]?.click());
    expect(root().style.getPropertyValue("--from")).toBe("2");
    expect(root().classList.contains("moved")).toBe(true);
  });

  it("moves with the arrow keys", async () => {
    const view = await mountComponent(stepTimeline, {
      attrs: { interactive: "", current: "1" },
      props: { steps },
    });
    await view.act(() => key(view.queryAll("li button")[0] as HTMLElement, "ArrowRight"));
    expect(view.expectEvent("change")).toEqual({ selected: "pay", step: 2 });
    expect(view.shadowRoot.activeElement?.textContent).toContain("Payment");
  });

  it("follows a new `current` from the page without emitting", async () => {
    const view = await mountComponent(stepTimeline, { attrs: { current: "1" }, props: { steps } });
    await view.setAttribute("current", "3");
    expect(states(view.queryAll("li"))).toEqual(["item done", "item done", "item current"]);
    expect(view.events).toHaveLength(0);
  });

  it("draws no steps until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(stepTimeline);
    expect(empty.queryAll("li")).toHaveLength(0);
    const view = await mountComponent(stepTimeline, { props: previewProps("nd-step-timeline") });
    expect(view.queryAll("li")).toHaveLength(4);
  });

  it("only shows the steps unless it is interactive: no buttons, no tab stops", async () => {
    const view = await mountComponent(stepTimeline, { attrs: { current: "2" }, props: { steps } });
    expect(view.queryAll("button")).toHaveLength(0);
    expect(view.queryAll("[aria-current=step]")).toHaveLength(1);
  });

  it("keeps one tab stop when interactive", async () => {
    const view = await mountComponent(stepTimeline, {
      attrs: { interactive: "", current: "2" },
      props: { steps },
    });
    expect(view.queryAll("button").map((button) => button.tabIndex)).toEqual([-1, 0, -1]);
  });
});
