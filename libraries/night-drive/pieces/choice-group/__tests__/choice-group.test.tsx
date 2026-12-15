import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { key } from "#test/events";
import choiceGroup from "../src/index";

afterEach(cleanup);

const options = [
  { id: "std", label: "Standard", hint: "3 to 5 days" },
  { id: "exp", label: "Express" },
  { id: "pick", label: "Pickup" },
];
const checked = (tiles: HTMLElement[]) => tiles.map((tile) => tile.getAttribute("aria-checked"));

describe("nd-choice-group", () => {
  it("is a radio group named by its title, with one tab stop", async () => {
    const view = await mountComponent(choiceGroup, {
      attrs: { label: "Delivery" },
      props: { options, selected: ["exp"] },
    });
    const group = view.query("[role=radiogroup]");
    expect(view.query(`#${group.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Delivery",
    );
    const tiles = view.queryAll("[role=radio]");
    expect(checked(tiles)).toEqual(["false", "true", "false"]);
    expect(tiles.map((tile) => tile.tabIndex)).toEqual([-1, 0, -1]);
    expect(view.query(".hint").textContent).toBe("3 to 5 days");
  });

  it("chooses one tile at a time and emits change", async () => {
    const view = await mountComponent(choiceGroup, { props: { options } });
    await view.act(() => view.queryAll("[role=radio]")[2]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: ["pick"] });
    await view.act(() => view.queryAll("[role=radio]")[2]?.click());
    expect(view.events).toHaveLength(1);
    await view.act(() => view.queryAll("[role=radio]")[0]?.click());
    expect(checked(view.queryAll("[role=radio]"))).toEqual(["true", "false", "false"]);
  });

  it("moves the choice and the focus with the arrow keys", async () => {
    const view = await mountComponent(choiceGroup, { props: { options, selected: ["std"] } });
    const first = view.queryAll("[role=radio]")[0] as HTMLElement;
    await view.act(() => key(first, "ArrowDown"));
    expect(view.expectEvent("change")).toEqual({ selected: ["exp"] });
    expect(view.shadowRoot.activeElement?.textContent).toBe("Express");
  });

  it("is a group of checkboxes in multiple mode, each a tab stop", async () => {
    const view = await mountComponent(choiceGroup, {
      attrs: { mode: "multiple" },
      props: { options, selected: ["std"] },
    });
    expect(view.queryAll("[role=group]")).toHaveLength(1);
    const boxes = view.queryAll("[role=checkbox]");
    expect(boxes.map((box) => box.tabIndex)).toEqual([0, 0, 0]);
    await view.act(() => boxes[2]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: ["std", "pick"] });
    await view.act(() => view.queryAll("[role=checkbox]")[0]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: ["pick"] });
  });

  it("follows a new selection from the page without emitting", async () => {
    const view = await mountComponent(choiceGroup, { props: { options, selected: ["std"] } });
    await view.setProps({ selected: ["pick"] });
    expect(checked(view.queryAll("[role=radio]"))).toEqual(["false", "false", "true"]);
    expect(view.events).toHaveLength(0);
  });

  it("submits the chosen ids with a form, and nothing when none is chosen", async () => {
    const view = await mountComponent(choiceGroup, {
      attrs: { mode: "multiple" },
      props: { options },
    });
    expect(view.form?.value).toBeNull();
    await view.act(() => view.queryAll("[role=checkbox]")[1]?.click());
    await view.act(() => view.queryAll("[role=checkbox]")[0]?.click());
    expect(view.form?.value).toBe("std,exp");
  });

  it("keeps its title for screen readers only on request", async () => {
    const view = await mountComponent(choiceGroup, {
      attrs: { label: "Delivery", "hide-label": "" },
      props: { options },
    });
    expect(view.query("#label").classList.contains("nd-sr")).toBe(true);
    expect(view.query("#label").textContent).toBe("Delivery");
  });

  it("refuses input while disabled, and says so", async () => {
    const view = await mountComponent(choiceGroup, { attrs: { disabled: "" }, props: { options } });
    expect(view.query("[role=radiogroup]").getAttribute("aria-disabled")).toBe("true");
    await view.act(() => (view.queryAll("[role=radio]")[0] as HTMLElement).click());
    expect(view.events).toHaveLength(0);
  });
});
