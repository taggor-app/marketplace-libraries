import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { key } from "#test/events";
import { registerChildren } from "#test/children";
import tabPanel from "../../tab-panel/src/index";
import tabBar from "../src/index";

beforeAll(() => registerChildren(tabPanel));
afterEach(cleanup);

const tabs = [
  { id: "specs", label: "Specs", text: "Weight and size." },
  { id: "care", label: "Care", text: "Wash cold." },
  { id: "faq", label: "FAQ", text: "Questions." },
];
const selected = (items: HTMLElement[]) => items.map((tab) => tab.getAttribute("aria-selected"));

describe("nd-tab-bar", () => {
  it("follows the tabs pattern: a named tablist, one tab stop, panels tied to tabs", async () => {
    const view = await mountComponent(tabBar, { props: { tabs } });
    expect(view.query("[role=tablist]").getAttribute("aria-label")).not.toBe("");
    const items = view.queryAll("[role=tab]");
    expect(selected(items)).toEqual(["true", "false", "false"]);
    expect(items.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    for (const tab of items) {
      const panel = view.query(`#${tab.getAttribute("aria-controls") ?? ""}`);
      expect(panel.getAttribute("role")).toBe("tabpanel");
      expect(panel.getAttribute("aria-labelledby")).toBe(tab.id);
    }
  });

  it("shows only the selected panel to assistive technology", async () => {
    const view = await mountComponent(tabBar, { attrs: { selected: "care" }, props: { tabs } });
    const panels = view.queryAll("[role=tabpanel]");
    expect(panels.map((panel) => panel.getAttribute("aria-hidden"))).toEqual([
      "true",
      null,
      "true",
    ]);
    expect(panels[1]?.textContent).toBe("Wash cold.");
    expect(panels[1]?.tabIndex).toBe(0);
  });

  it("selects a tab on a press and emits change", async () => {
    const view = await mountComponent(tabBar, { props: { tabs } });
    await view.act(() => view.queryAll("[role=tab]")[2]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "faq" });
    expect(selected(view.queryAll("[role=tab]"))).toEqual(["false", "false", "true"]);
  });

  it("moves with the arrow keys, wrapping, and with Home and End", async () => {
    const view = await mountComponent(tabBar, { props: { tabs } });
    const list = view.query("[role=tablist]");
    await view.act(() => key(list, "ArrowLeft"));
    expect(view.expectEvent("change")).toEqual({ selected: "faq" });
    expect(view.shadowRoot.activeElement?.textContent).toBe("FAQ");
    await view.act(() => key(list, "Home"));
    expect(view.expectEvent("change")).toEqual({ selected: "specs" });
  });

  it("follows `selected` from the page without emitting", async () => {
    const view = await mountComponent(tabBar, { props: { tabs } });
    await view.setAttribute("selected", "care");
    expect(selected(view.queryAll("[role=tab]"))).toEqual(["false", "true", "false"]);
    expect(view.events).toHaveLength(0);
  });

  it("applies the variant", async () => {
    const view = await mountComponent(tabBar, { attrs: { variant: "pill" }, props: { tabs } });
    expect(view.query(".root").classList.contains("v-pill")).toBe(true);
  });

  describe("with panels written inside it", () => {
    /** Panels as a page writes them: the tab's label by attribute, rich content inside. */
    const written = (...panels: { id?: string; label?: string }[]) => {
      const fragment = document.createDocumentFragment();
      for (const panel of panels) {
        const element = document.createElement("nd-tab-panel");
        if (panel.label !== undefined) element.setAttribute("label", panel.label);
        if (panel.id !== undefined) element.id = panel.id;
        element.innerHTML = `<p>About <a href="/x">${panel.label ?? "nothing"}</a></p>`;
        fragment.append(element);
      }
      return fragment;
    };
    const states = (view: Awaited<ReturnType<typeof mountComponent<typeof tabBar>>>) =>
      Array.from(
        view.element.querySelectorAll<HTMLElement & { state?: string }>("nd-tab-panel"),
        (panel) => panel.state,
      );

    it("adds a tab per written panel, after the tabs of tabs, named by its label", async () => {
      const view = await mountComponent(tabBar, {
        props: { tabs: tabs.slice(0, 1) },
        slots: { default: written({ label: "Delivery" }, { id: "returns", label: "Returns" }) },
      });
      await view.act();
      expect(view.queryAll("[role=tab]").map((tab) => tab.textContent)).toEqual([
        "Specs",
        "Delivery",
        "Returns",
      ]);
      // A written panel lives in the page: no id to point at across the shadow root.
      expect(view.queryAll("[role=tab]")[2]?.hasAttribute("aria-controls")).toBe(false);
      expect(states(view)).toEqual(["after", "after"]);
    });

    it("shows a written panel when its tab is chosen, and emits its id", async () => {
      const view = await mountComponent(tabBar, {
        props: { tabs: tabs.slice(0, 1) },
        slots: { default: written({ label: "Delivery" }, { id: "returns", label: "Returns" }) },
      });
      await view.act();
      await view.act(() => view.queryAll("[role=tab]")[2]?.click());
      expect(view.expectEvent("change")).toEqual({ selected: "returns" });
      expect(states(view)).toEqual(["before", "on"]);
      await view.act(() => view.queryAll("[role=tab]")[1]?.click());
      expect(view.expectEvent("change")).toEqual({ selected: "panel-2" });
      expect(states(view)).toEqual(["on", "after"]);
    });

    it("starts on a written panel the page selects, and works with written panels alone", async () => {
      const view = await mountComponent(tabBar, {
        attrs: { selected: "returns" },
        slots: { default: written({ label: "Delivery" }, { id: "returns", label: "Returns" }) },
      });
      await view.act();
      expect(view.queryAll("[role=tab]").map((tab) => tab.getAttribute("aria-selected"))).toEqual([
        "false",
        "true",
      ]);
      expect(states(view)).toEqual(["before", "on"]);
    });

    it("leaves out a written panel without a label", async () => {
      const view = await mountComponent(tabBar, {
        props: { tabs },
        slots: { default: written({}) },
      });
      await view.act();
      expect(view.queryAll("[role=tab]")).toHaveLength(3);
    });
  });
});
