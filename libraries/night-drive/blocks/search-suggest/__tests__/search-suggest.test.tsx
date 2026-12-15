import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { typeInto } from "#test/events";
import { child, registerChildren } from "#test/children";
import chip from "../../../pieces/chip/src/index";
import iconButton from "../../../pieces/icon-button/src/index";
import searchSuggest, { SEARCH_WAIT_MS } from "../src/index";

beforeAll(() => registerChildren(chip, iconButton));
afterEach(cleanup);

const props = {
  items: [
    { id: "returns", label: "Returns and refunds", kind: "Help" },
    { id: "store", label: "Store locations" },
    { id: "sizes", label: "Size guide" },
  ],
  recent: ["sizes"],
};
type View = Awaited<ReturnType<typeof mountComponent<typeof searchSuggest>>>;
const type = (view: View, text: string) => {
  const input = view.query("input");
  typeInto(input, text);
};
const key = (view: View, name: string) =>
  view
    .query("input")
    .dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));

describe("nd-search-suggest", () => {
  it("is a combobox that controls a listbox, closed at rest", async () => {
    const view = await mountComponent(searchSuggest, {
      attrs: { texts: JSON.stringify({ label: "Search help" }) },
      props,
    });
    const input = view.query("[role=combobox]");
    expect(input.getAttribute("aria-label")).toBe("Search help");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.getAttribute("aria-autocomplete")).toBe("list");
    expect(view.query(`#${input.getAttribute("aria-controls") ?? ""}`).getAttribute("role")).toBe(
      "listbox",
    );
    expect(view.queryAll("[role=option]")).toHaveLength(0);
  });

  it("suggests as the visitor types, with the match marked and the count announced", async () => {
    const view = await mountComponent(searchSuggest, { props });
    type(view, "st");
    await view.act();
    const input = view.query("[role=combobox]");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    const options = view.queryAll("[role=option]");
    expect(options.map((option) => option.querySelector(".name")?.textContent)).toEqual([
      "Store locations",
    ]);
    expect(view.query("mark").textContent).toBe("St");
    expect(input.getAttribute("aria-activedescendant")).toBe(options[0]?.id);
    expect(view.query("[role=status]").textContent).toBe("1 suggestion");
  });

  it("moves the active option with the arrows and picks it with Enter", async () => {
    const view = await mountComponent(searchSuggest, { props });
    type(view, "s");
    await view.act();
    await view.act(() => key(view, "ArrowDown"));
    const options = view.queryAll("[role=option]");
    expect(options.map((option) => option.getAttribute("aria-selected"))).toEqual([
      "false",
      "true",
      "false",
    ]);
    await view.act(() => key(view, "Enter"));
    const picked = options[1]?.querySelector(".name")?.textContent ?? "";
    expect(view.query("input").value).toBe(picked);
    expect(view.query("[role=status]").textContent).toBe(`Selected: ${picked}`);
    expect(view.events).toHaveLength(1);
  });

  it("turns the magnifier into a check after a pick, unless hideCheck", async () => {
    const view = await mountComponent(searchSuggest, { props });
    type(view, "s");
    await view.act();
    await view.act(() => key(view, "ArrowDown"));
    await view.act(() => key(view, "Enter"));
    expect(view.query(".root").classList.contains("picked")).toBe(true);
    expect(view.queryAll(".tick")).toHaveLength(1);

    const quiet = await mountComponent(searchSuggest, { attrs: { "hide-check": "" }, props });
    type(quiet, "s");
    await quiet.act();
    await quiet.act(() => key(quiet, "ArrowDown"));
    await quiet.act(() => key(quiet, "Enter"));
    expect(quiet.query(".root").classList.contains("picked")).toBe(false);
    expect(quiet.queryAll(".tick")).toHaveLength(0);
  });

  it("emits select with the id only, never with what was typed", async () => {
    const view = await mountComponent(searchSuggest, { props });
    type(view, "retur");
    await view.act();
    await view.act(() => view.query("[role=option]").click());
    expect(view.expectEvent("select")).toEqual({ id: "returns" });
    expect(JSON.stringify(view.events)).not.toContain('retur"');
  });

  it("closes the list with Escape, then clears the field", async () => {
    const view = await mountComponent(searchSuggest, { props });
    type(view, "s");
    await view.act();
    await view.act(() => key(view, "Escape"));
    expect(view.queryAll("[role=option]")).toHaveLength(0);
    expect(view.query("input").value).toBe("s");
    await view.act(() => key(view, "Escape"));
    expect(view.query("input").value).toBe("");
  });

  it("says when nothing matches", async () => {
    const view = await mountComponent(searchSuggest, { props });
    type(view, "zzz");
    await view.act();
    expect(view.query(".none").textContent).toBe("No matches. Try another word.");
    expect(view.query("[role=status]").textContent).toBe("No matches. Try another word.");
  });

  it("offers recent searches as chips, and picks one on a press", async () => {
    const view = await mountComponent(searchSuggest, { props });
    expect(view.query("[role=group]").getAttribute("aria-label")).toBe("Recent");
    const recent = child(view.shadowRoot, "nd-chip").shadowRoot.querySelector("button");
    expect(recent?.textContent).toBe("Size guide");
    await view.act(() => recent?.click());
    expect(view.expectEvent("select")).toEqual({ id: "sizes" });
  });

  it("clears the field with the clear control", async () => {
    const view = await mountComponent(searchSuggest, { props });
    type(view, "st");
    await view.act();
    const clear = child(view.shadowRoot, "nd-icon-button").shadowRoot.querySelector("button");
    expect(clear?.getAttribute("aria-label")).toBe("Clear the search");
    await view.act(() => clear?.click());
    expect(view.query("input").value).toBe("");
  });

  it("emits submit with the text on Enter when there is nothing to pick", async () => {
    const view = await mountComponent(searchSuggest, { props });
    type(view, "zzz");
    await view.act();
    await view.act(() => key(view, "Enter"));
    expect(view.expectEvent("submit")).toEqual({ query: "zzz" });
  });

  describe("with remote", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("asks the page to search once the visitor pauses, and filters nothing", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const view = await mountComponent(searchSuggest, { attrs: { remote: "" }, props });
      type(view, "st");
      await view.act();
      expect(view.events).toHaveLength(0);
      await view.act(() => vi.advanceTimersByTime(SEARCH_WAIT_MS));
      expect(view.expectEvent("search")).toEqual({ query: "st" });
      // The items are the page's results: all of them show, in order, the text marked where it is.
      expect(
        view.queryAll("[role=option]").map((option) => option.querySelector(".name")?.textContent),
      ).toEqual(["Returns and refunds", "Store locations", "Size guide"]);
      expect(view.queryAll("mark").map((mark) => mark.textContent)).toEqual(["St"]);
    });

    it("waits as long as the page asks before it searches", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const view = await mountComponent(searchSuggest, {
        attrs: { remote: "", wait: "600" },
        props,
      });
      type(view, "st");
      await view.act();
      await view.act(() => vi.advanceTimersByTime(SEARCH_WAIT_MS));
      expect(view.events).toHaveLength(0);
      await view.act(() => vi.advanceTimersByTime(600 - SEARCH_WAIT_MS));
      expect(view.expectEvent("search")).toEqual({ query: "st" });
    });

    it("says it is searching while the results are on their way", async () => {
      const view = await mountComponent(searchSuggest, {
        attrs: { remote: "", loading: "" },
        props: { items: [] },
      });
      type(view, "st");
      await view.act();
      expect(view.query(".none").textContent).toBe("Searching…");
      expect(view.query("[role=status]").textContent).toBe("Searching…");
    });

    it("shows no sample content", async () => {
      const view = await mountComponent(searchSuggest, { attrs: { remote: "" } });
      expect(view.queryAll("nd-chip")).toHaveLength(0);
    });
  });
});
