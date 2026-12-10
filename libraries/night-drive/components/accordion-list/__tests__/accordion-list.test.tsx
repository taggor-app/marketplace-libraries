import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import disclosureRow from "../../disclosure-row/src/index";
import accordionList from "../src/index";

beforeAll(() => registerChildren(disclosureRow));
afterEach(cleanup);

const items = [
  { id: "a", heading: "First", text: "One." },
  { id: "b", heading: "Second", text: "Two." },
  { id: "c", heading: "Third", text: "Three." },
];
const rowButton = (root: ShadowRoot, index: number) =>
  child(root, "nd-disclosure-row", index).shadowRoot.querySelector("button");
const expanded = (root: ShadowRoot) =>
  items.map((_item, index) => rowButton(root, index)?.getAttribute("aria-expanded"));

describe("nd-accordion-list", () => {
  it("draws one row per item, the first open, with no group of its own", async () => {
    const view = await mountComponent(accordionList, { props: { items } });
    expect(view.queryAll("[role=group]")).toHaveLength(0);
    expect(view.queryAll("nd-disclosure-row")).toHaveLength(3);
    expect(rowButton(view.shadowRoot, 1)?.textContent).toBe("Second");
    expect(expanded(view.shadowRoot)).toEqual(["true", "false", "false"]);
  });

  it("keeps one row open at a time in single mode", async () => {
    const view = await mountComponent(accordionList, { props: { items } });
    await view.act(() => rowButton(view.shadowRoot, 2)?.click());
    expect(expanded(view.shadowRoot)).toEqual(["false", "false", "true"]);
    expect(view.expectEvent("toggle")).toEqual({ id: "c", open: true });
    await view.act(() => rowButton(view.shadowRoot, 2)?.click());
    expect(expanded(view.shadowRoot)).toEqual(["false", "false", "false"]);
    expect(view.expectEvent("toggle")).toEqual({ id: "c", open: false });
  });

  it("lets several rows stay open in multiple mode", async () => {
    const view = await mountComponent(accordionList, {
      attrs: { mode: "multiple" },
      props: { items, open: ["a", "c"] },
    });
    expect(expanded(view.shadowRoot)).toEqual(["true", "false", "true"]);
    await view.act(() => rowButton(view.shadowRoot, 1)?.click());
    expect(expanded(view.shadowRoot)).toEqual(["true", "true", "true"]);
  });

  it("starts with every row closed for an empty `open`", async () => {
    const view = await mountComponent(accordionList, { props: { items, open: [] } });
    expect(expanded(view.shadowRoot)).toEqual(["false", "false", "false"]);
  });

  it("does not leak the rows' own events to the page", async () => {
    const view = await mountComponent(accordionList, { props: { items } });
    let leaked = 0;
    document.addEventListener("nd-disclosure-row:toggle", () => {
      leaked += 1;
    });
    await view.act(() => rowButton(view.shadowRoot, 1)?.click());
    expect(leaked).toBe(0);
    expect(view.events).toHaveLength(1);
  });

  it("staggers the rows", async () => {
    const view = await mountComponent(accordionList, { props: { items } });
    expect(
      view.queryAll("nd-disclosure-row").map((row) => row.style.getPropertyValue("--nd-i")),
    ).toEqual(["0", "1", "2"]);
  });

  it("follows a new `open` from the page without emitting", async () => {
    const view = await mountComponent(accordionList, { props: { items, open: ["a"] } });
    await view.setProps({ open: ["b"] });
    expect(expanded(view.shadowRoot)).toEqual(["false", "true", "false"]);
    expect(view.events).toHaveLength(0);
  });

  describe("with rows written inside it", () => {
    /** Rows as a page writes them: headings by attribute, rich answers inside. */
    const written = (...rows: { id?: string; heading: string; open?: boolean }[]) => {
      const fragment = document.createDocumentFragment();
      for (const row of rows) {
        const element = document.createElement("nd-disclosure-row");
        element.setAttribute("heading", row.heading);
        if (row.id !== undefined) element.id = row.id;
        if (row.open === true) element.setAttribute("open", "");
        element.innerHTML = `<p>About <a href="/x">${row.heading}</a></p>`;
        fragment.append(element);
      }
      return fragment;
    };
    const writtenButtons = (
      view: Awaited<ReturnType<typeof mountComponent<typeof accordionList>>>,
    ) =>
      Array.from(view.element.querySelectorAll("nd-disclosure-row"), (row) =>
        row.shadowRoot?.querySelector("button"),
      );
    const states = (view: Awaited<ReturnType<typeof mountComponent<typeof accordionList>>>) =>
      writtenButtons(view).map((button) => button?.getAttribute("aria-expanded"));

    it("shows the page's rows after the items, the first item open", async () => {
      const view = await mountComponent(accordionList, {
        props: { items },
        slots: { default: written({ heading: "Delivery" }, { heading: "Returns" }) },
      });
      await view.act();
      expect(view.queryAll("nd-disclosure-row")).toHaveLength(3);
      expect(view.query("slot").hidden).toBe(false);
      expect(expanded(view.shadowRoot)).toEqual(["true", "false", "false"]);
      expect(states(view)).toEqual(["false", "false"]);
    });

    it("keeps one row open across items and written rows", async () => {
      const view = await mountComponent(accordionList, {
        props: { items },
        slots: { default: written({ id: "ship", heading: "Delivery" }) },
      });
      await view.act();
      await view.act(() => writtenButtons(view)[0]?.click());
      expect(states(view)).toEqual(["true"]);
      expect(expanded(view.shadowRoot)).toEqual(["false", "false", "false"]);
      expect(view.expectEvent("toggle")).toEqual({ id: "ship", open: true });
      await view.act(() => rowButton(view.shadowRoot, 1)?.click());
      expect(states(view)).toEqual(["false"]);
      expect(expanded(view.shadowRoot)).toEqual(["false", "true", "false"]);
    });

    it("opens one row at a time and speaks for them with its own toggle", async () => {
      const view = await mountComponent(accordionList, {
        slots: {
          default: written({ id: "ship", heading: "Delivery" }, { id: "back", heading: "Returns" }),
        },
      });
      await view.act();
      await view.act(() => writtenButtons(view)[1]?.click());
      expect(states(view)).toEqual(["false", "true"]);
      expect(view.expectEvent("toggle")).toEqual({ id: "back", open: true });
    });

    it("starts with the rows the page marked open, and gives them its heading level", async () => {
      const view = await mountComponent(accordionList, {
        attrs: { mode: "multiple", level: "4" },
        slots: {
          default: written({ heading: "Delivery" }, { heading: "Returns", open: true }),
        },
      });
      await view.act();
      expect(states(view)).toEqual(["false", "true"]);
      const heading = view.element
        .querySelector("nd-disclosure-row")
        ?.shadowRoot?.querySelector("h4");
      expect(heading).not.toBeNull();
    });

    it("keeps its items when the page writes something other than rows inside it", async () => {
      const view = await mountComponent(accordionList, {
        props: { items },
        slots: { default: "Some stray text" },
      });
      await view.act();
      expect(view.queryAll("nd-disclosure-row")).toHaveLength(3);
      expect(view.query("slot").hidden).toBe(true);
    });
  });
});
