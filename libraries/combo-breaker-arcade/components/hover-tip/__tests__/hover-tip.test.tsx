import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import hoverTip from "../src/index";

afterEach(cleanup);

type View = Awaited<ReturnType<typeof mountComponent<typeof hoverTip>>>;
const shown = (view: View) => view.query("[role=tooltip]").classList.contains("open");

describe("cb-hover-tip", () => {
  it("is an info button described by its note, hidden at rest", async () => {
    const view = await mountComponent(hoverTip, { attrs: { text: "Billed once a year." } });
    const mark = view.query("button");
    expect(mark.getAttribute("aria-label")).toBe("More information");
    expect(view.query(`#${mark.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "Billed once a year.",
    );
    expect(shown(view)).toBe(false);
  });

  it("shows on focus and hides on blur", async () => {
    const view = await mountComponent(hoverTip, { attrs: { text: "Billed once a year." } });
    await view.act(() => view.query("button").dispatchEvent(new FocusEvent("focus")));
    expect(shown(view)).toBe(true);
    await view.act(() => view.query("button").dispatchEvent(new FocusEvent("blur")));
    expect(shown(view)).toBe(false);
  });

  it("shows beside its mark when asked", async () => {
    const view = await mountComponent(hoverTip, {
      attrs: { text: "Billed once a year.", side: "end" },
    });
    await view.act(() => view.query("button").dispatchEvent(new FocusEvent("focus")));
    expect(view.query("[role=tooltip]").classList.contains("right")).toBe(true);
  });

  it("toggles on a press, and hides on Escape", async () => {
    const view = await mountComponent(hoverTip, { attrs: { text: "Billed once a year." } });
    await view.act(() => view.query("button").click());
    expect(shown(view)).toBe(true);
    expect(view.query("button").getAttribute("aria-expanded")).toBe("true");
    await view.act(() =>
      view
        .query("button")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    );
    expect(shown(view)).toBe(false);
    await view.act(() => view.query("button").click());
    expect(shown(view)).toBe(true);
    await view.act(() => view.query("button").click());
    expect(shown(view)).toBe(false);
  });

  it("uses the slotted words as its mark", async () => {
    const view = await mountComponent(hoverTip, {
      attrs: { text: "Annual recurring revenue." },
      slots: { default: "ARR" },
    });
    const mark = view.query("button");
    expect(mark.classList.contains("word")).toBe(true);
    expect(mark.hasAttribute("aria-label")).toBe(false);
    expect(view.queryAll("svg")).toHaveLength(0);
  });
});
