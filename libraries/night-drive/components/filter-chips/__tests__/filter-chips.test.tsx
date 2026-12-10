import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import chip from "../../chip/src/index";
import filterChips from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(chip));
afterEach(cleanup);

const chips = [
  { id: "new", label: "New in" },
  { id: "sale", label: "On sale" },
  { id: "stock", label: "In stock" },
];
const chipButton = (root: ShadowRoot, index: number) =>
  child(root, "nd-chip", index).shadowRoot.querySelector("button");
const pressed = (root: ShadowRoot) =>
  chips.map((_chip, index) => chipButton(root, index)?.getAttribute("aria-pressed"));

describe("nd-filter-chips", () => {
  it("is a named group with one chip per filter", async () => {
    const view = await mountComponent(filterChips, { props: { options: chips } });
    const group = view.query("[role=group]");
    expect(group.getAttribute("aria-label")).toBe("Filters");
    expect(view.queryAll("nd-chip")).toHaveLength(3);
    expect(chipButton(view.shadowRoot, 1)?.textContent).toBe("On sale");
    expect(pressed(view.shadowRoot)).toEqual(["false", "false", "false"]);
  });

  it("starts with the selection of the page", async () => {
    const view = await mountComponent(filterChips, {
      props: { options: chips, selected: ["stock", "new"] },
    });
    expect(pressed(view.shadowRoot)).toEqual(["true", "false", "true"]);
    expect(view.query("[role=status]").textContent).toBe("Filters selected: 2");
  });

  it("emits change with the ids selected, in the order of the chips", async () => {
    const view = await mountComponent(filterChips, { props: { options: chips } });
    await view.act(() => chipButton(view.shadowRoot, 2)?.click());
    await view.act(() => chipButton(view.shadowRoot, 0)?.click());
    expect(view.expectEvent("change")).toEqual({ selected: ["new", "stock"] });
    await view.act(() => chipButton(view.shadowRoot, 2)?.click());
    expect(view.expectEvent("change")).toEqual({ selected: ["new"] });
  });

  it("shows a clear chip with the count while something is selected", async () => {
    const view = await mountComponent(filterChips, {
      props: { options: chips, selected: ["sale"] },
    });
    const clear = view.query(".clear");
    expect(view.query(".end").classList.contains("show")).toBe(true);
    expect(clear.getAttribute("aria-label")).toBe("Clear filters (1 selected)");
    await view.act(() => clear.click());
    expect(view.expectEvent("change")).toEqual({ selected: [] });
    expect(pressed(view.shadowRoot)).toEqual(["false", "false", "false"]);
    expect(view.query(".end").classList.contains("show")).toBe(false);
    expect((view.query(".clear") as HTMLButtonElement).disabled).toBe(true);
  });

  it("follows a new selection from the page without emitting", async () => {
    const view = await mountComponent(filterChips, {
      props: { options: chips, selected: ["sale"] },
    });
    await view.setProps({ selected: ["new"] });
    expect(pressed(view.shadowRoot)).toEqual(["true", "false", "false"]);
    expect(view.events).toHaveLength(0);
  });

  it("draws no chips until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(filterChips);
    expect(empty.queryAll("nd-chip")).toHaveLength(0);
    const view = await mountComponent(filterChips, { props: previewProps("nd-filter-chips") });
    expect(view.queryAll("nd-chip")).toHaveLength(5);
  });

  it("staggers the chips", async () => {
    const view = await mountComponent(filterChips, { props: { options: chips } });
    expect(view.queryAll(".nd-rise").map((item) => item.style.getPropertyValue("--nd-i"))).toEqual([
      "0",
      "1",
      "2",
    ]);
  });
});
