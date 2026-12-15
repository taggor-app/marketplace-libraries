import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import selectMenu from "../src/index";

afterEach(cleanup);

const props = {
  options: [
    { id: "s", label: "Small" },
    { id: "m", label: "Medium", hint: "Most picked" },
    { id: "l", label: "Large" },
  ],
};
type View = Awaited<ReturnType<typeof mountComponent<typeof selectMenu>>>;
const key = (view: View, name: string) =>
  view
    .query("[role=combobox]")
    .dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));

describe("fl-select-menu", () => {
  it("is a combobox named by its label and its value, closed at rest", async () => {
    const view = await mountComponent(selectMenu, { attrs: { label: "Size" }, props });
    const field = view.query("[role=combobox]");
    expect(field.getAttribute("aria-expanded")).toBe("false");
    expect(field.getAttribute("aria-haspopup")).toBe("listbox");
    const name = (field.getAttribute("aria-labelledby") ?? "")
      .split(" ")
      .map((id) => view.query(`#${id}`).textContent);
    expect(name).toEqual(["Size", "Choose one"]);
    expect(view.query(`#${field.getAttribute("aria-controls") ?? ""}`).getAttribute("role")).toBe(
      "listbox",
    );
  });

  it("opens on a press, picks an option and emits change", async () => {
    const view = await mountComponent(selectMenu, { props });
    await view.act(() => view.query("[role=combobox]").click());
    expect(view.query("[role=combobox]").getAttribute("aria-expanded")).toBe("true");
    await view.act(() => view.queryAll("[role=option]")[1]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "m" });
    expect(view.query("#value").textContent).toBe("Medium");
    expect(view.query("[role=combobox]").getAttribute("aria-expanded")).toBe("false");
    expect(view.form?.value).toBe("m");
  });

  it("moves the active option with the arrows and picks it with Enter", async () => {
    const view = await mountComponent(selectMenu, { attrs: { selected: "s" }, props });
    await view.act(() => key(view, "ArrowDown"));
    const field = view.query("[role=combobox]");
    expect(field.getAttribute("aria-activedescendant")).toBe("o-0");
    await view.act(() => key(view, "ArrowDown"));
    await view.act(() => key(view, "End"));
    expect(field.getAttribute("aria-activedescendant")).toBe("o-2");
    await view.act(() => key(view, "Enter"));
    expect(view.expectEvent("change")).toEqual({ selected: "l" });
  });

  it("closes with Escape and changes nothing", async () => {
    const view = await mountComponent(selectMenu, { props });
    await view.act(() => key(view, " "));
    await view.act(() => key(view, "Escape"));
    expect(view.query("[role=combobox]").getAttribute("aria-expanded")).toBe("false");
    expect(view.events).toHaveLength(0);
  });

  it("picks the option a typed letter finds while closed", async () => {
    const view = await mountComponent(selectMenu, { props });
    await view.act(() => key(view, "l"));
    expect(view.expectEvent("change")).toEqual({ selected: "l" });
  });

  it("follows the page's selected, and marks it in the list", async () => {
    const view = await mountComponent(selectMenu, { attrs: { selected: "m" }, props });
    expect(view.query("#value").textContent).toBe("Medium");
    expect(
      view.queryAll("[role=option]").map((option) => option.getAttribute("aria-selected")),
    ).toEqual(["false", "true", "false"]);
    await view.setAttribute("selected", "s");
    expect(view.query("#value").textContent).toBe("Small");
    expect(view.events).toHaveLength(0);
  });

  it("holds the form back while required and empty, and says so once left", async () => {
    const view = await mountComponent(selectMenu, { attrs: { required: "" }, props });
    expect(view.form?.validationMessage).toBe("Choose an option.");
    expect(view.queryAll(".fl-error")).toHaveLength(0);
    await view.act(() => view.query("[role=combobox]").dispatchEvent(new FocusEvent("blur")));
    expect(view.query("[role=alert]").textContent).toBe("Choose an option.");
  });

  it("refuses input while disabled", async () => {
    const view = await mountComponent(selectMenu, { attrs: { disabled: "" }, props });
    await view.act(() => view.query("[role=combobox]").click());
    expect(view.query("[role=combobox]").getAttribute("aria-expanded")).toBe("false");
  });
});
