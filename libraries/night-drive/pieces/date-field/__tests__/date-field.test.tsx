import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import dateField from "../src/index";

afterEach(cleanup);

type View = Awaited<ReturnType<typeof mountComponent<typeof dateField>>>;
const field = (view: View) => view.query(".field");
const day = (view: View, iso: string) => view.query(`[data-day="${iso}"]`);
const key = (target: Element, name: string, shiftKey = false) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, shiftKey, bubbles: true, cancelable: true }),
  );
const attrs = { value: "2026-03-09", label: "Check-in" };

describe("nd-date-field", () => {
  it("is a button named by its label and its day, shown in the site's language", async () => {
    const view = await mountComponent(dateField, { attrs });
    const name = (field(view).getAttribute("aria-labelledby") ?? "")
      .split(" ")
      .map((id) => view.query(`#${id}`).textContent);
    expect(name).toEqual(["Check-in", "March 9, 2026"]);
    expect(field(view).getAttribute("aria-haspopup")).toBe("dialog");
    expect(view.form?.value).toBe("2026-03-09");
  });

  it("opens the calendar on the chosen day's month, with the focus on that day", async () => {
    const view = await mountComponent(dateField, { attrs });
    await view.act(() => field(view).click());
    expect(field(view).getAttribute("aria-expanded")).toBe("true");
    expect(view.query(".month").textContent).toBe("March 2026");
    expect(view.shadowRoot.activeElement).toBe(day(view, "2026-03-09"));
    expect(day(view, "2026-03-09").getAttribute("aria-label")).toBe("Monday, March 9, 2026");
    expect(view.query("[aria-selected=true] button").textContent).toBe("9");
  });

  it("picks a day on a press, emits change and closes", async () => {
    const view = await mountComponent(dateField, { attrs });
    await view.act(() => field(view).click());
    await view.act(() => day(view, "2026-03-20").click());
    expect(view.expectEvent("change")).toEqual({ value: "2026-03-20" });
    expect(field(view).getAttribute("aria-expanded")).toBe("false");
    expect(view.query("#value").textContent).toBe("March 20, 2026");
    expect(view.form?.value).toBe("2026-03-20");
  });

  it("walks the days with the keys, and changes the month with the page keys", async () => {
    const view = await mountComponent(dateField, { attrs });
    await view.act(() => field(view).click());
    await view.act(() => key(day(view, "2026-03-09"), "ArrowDown"));
    expect(view.shadowRoot.activeElement).toBe(day(view, "2026-03-16"));
    await view.act(() => key(day(view, "2026-03-16"), "PageDown"));
    expect(view.query(".month").textContent).toBe("April 2026");
    expect(view.shadowRoot.activeElement).toBe(day(view, "2026-04-16"));
    await view.act(() => key(day(view, "2026-04-16"), "Escape"));
    expect(field(view).getAttribute("aria-expanded")).toBe("false");
    expect(view.events).toHaveLength(0);
  });

  it("refuses the days outside min and max", async () => {
    const view = await mountComponent(dateField, {
      attrs: { ...attrs, min: "2026-03-05", max: "2026-03-25" },
    });
    await view.act(() => field(view).click());
    expect(day(view, "2026-03-04").getAttribute("aria-disabled")).toBe("true");
    await view.act(() => day(view, "2026-03-04").click());
    expect(view.events).toHaveLength(0);
    await view.act(() => key(day(view, "2026-03-09"), "PageDown"));
    expect(view.shadowRoot.activeElement).toBe(day(view, "2026-03-25"));
  });

  it("clears the day from the calendar", async () => {
    const view = await mountComponent(dateField, { attrs });
    await view.act(() => field(view).click());
    await view.act(() => view.queryAll(".foot button")[0]?.click());
    expect(view.expectEvent("change")).toEqual({ value: "" });
    expect(view.query("#value").textContent).toBe("Choose a date");
    expect(view.form?.value).toBeNull();
  });

  it("starts the week where it is asked to", async () => {
    const view = await mountComponent(dateField, { attrs: { ...attrs, "week-start": "sunday" } });
    await view.act(() => field(view).click());
    expect(view.query("thead th").getAttribute("abbr")).toBe("Sunday");
  });

  it("holds the form back while required and empty", async () => {
    const view = await mountComponent(dateField, { attrs: { required: "" } });
    expect(view.form?.validationMessage).toBe("Choose a date.");
  });
});
