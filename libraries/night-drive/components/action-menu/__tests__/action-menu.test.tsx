import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import actionMenu from "../src/index";

afterEach(cleanup);

const props = {
  items: [
    { id: "edit", label: "Edit" },
    { id: "docs", label: "Read the docs", link: "/docs" },
    { id: "lock", label: "Lock", disabled: true },
    { id: "delete", label: "Delete", danger: true },
  ],
};
type View = Awaited<ReturnType<typeof mountComponent<typeof actionMenu>>>;
const items = (view: View) => view.queryAll("[role=menuitem]");
const key = (target: Element, name: string) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }),
  );

describe("nd-action-menu", () => {
  it("is a menu button, closed at rest, named by default when it has no text", async () => {
    const view = await mountComponent(actionMenu, { props });
    const button = view.query("button.btn");
    expect(button.getAttribute("aria-haspopup")).toBe("menu");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.getAttribute("aria-label")).toBe("More actions");
    expect(view.query(`#${button.getAttribute("aria-controls") ?? ""}`).getAttribute("role")).toBe(
      "menu",
    );
  });

  it("keeps its text for screen readers with hideLabel", async () => {
    const view = await mountComponent(actionMenu, {
      attrs: { label: "Row actions", "hide-label": "" },
      props,
    });
    expect(view.query("button.btn").getAttribute("aria-label")).toBe("Row actions");
    expect(view.query("button.btn").classList.contains("round")).toBe(true);
  });

  it("shows its text on the button when it has one", async () => {
    const view = await mountComponent(actionMenu, { attrs: { label: "Options" }, props });
    expect(view.query("button.btn").textContent).toBe("Options");
    expect(view.query("button.btn").hasAttribute("aria-label")).toBe(false);
  });

  it("opens on a press with the focus on the first item, and emits select on a pick", async () => {
    const view = await mountComponent(actionMenu, { props });
    await view.act(() => view.query("button.btn").click());
    expect(view.query("button.btn").getAttribute("aria-expanded")).toBe("true");
    expect(view.shadowRoot.activeElement).toBe(items(view)[0]);
    await view.act(() => items(view)[3]?.click());
    expect(view.expectEvent("select")).toEqual({ id: "delete" });
    expect(view.query("button.btn").getAttribute("aria-expanded")).toBe("false");
  });

  it("moves between items with the arrows, wrapping, and closes on Escape", async () => {
    const view = await mountComponent(actionMenu, { props });
    await view.act(() => key(view.query("button.btn"), "ArrowUp"));
    expect(view.shadowRoot.activeElement).toBe(items(view)[3]);
    const last = items(view)[3];
    if (last === undefined) throw new Error("no item");
    key(last, "ArrowDown");
    expect(view.shadowRoot.activeElement).toBe(items(view)[0]);
    const first = items(view)[0];
    if (first === undefined) throw new Error("no item");
    await view.act(() => key(first, "Escape"));
    expect(view.query("button.btn").getAttribute("aria-expanded")).toBe("false");
    expect(view.shadowRoot.activeElement).toBe(view.query("button.btn"));
  });

  it("draws a link for an item with one, and ignores a disabled item", async () => {
    const view = await mountComponent(actionMenu, { props });
    await view.act(() => view.query("button.btn").click());
    expect(items(view)[1]?.getAttribute("href")).toBe("/docs");
    await view.act(() => items(view)[2]?.click());
    expect(view.events).toHaveLength(0);
    expect(view.query("button.btn").getAttribute("aria-expanded")).toBe("true");
  });
});
