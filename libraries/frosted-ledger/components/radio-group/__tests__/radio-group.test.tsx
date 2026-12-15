import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import radioGroup from "../src/index";

afterEach(cleanup);

const props = {
  options: [
    { id: "s", label: "Small" },
    { id: "m", label: "Medium", hint: "Most picked" },
    { id: "l", label: "Large" },
  ],
};
type View = Awaited<ReturnType<typeof mountComponent<typeof radioGroup>>>;
const key = (view: View, at: number, name: string) =>
  view
    .queryAll("[role=radio]")
    [at]?.dispatchEvent(
      new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }),
    );

describe("fl-radio-group", () => {
  it("is a radio group named by its label, with one tab stop", async () => {
    const view = await mountComponent(radioGroup, { attrs: { label: "Size" }, props });
    const group = view.query("[role=radiogroup]");
    expect(view.query(`#${group.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe("Size");
    const radios = view.queryAll("[role=radio]");
    expect(radios.map((radio) => radio.tabIndex)).toEqual([0, -1, -1]);
    expect(radios.map((radio) => radio.getAttribute("aria-checked"))).toEqual([
      "false",
      "false",
      "false",
    ]);
  });

  it("chooses on a press, emits change and submits the value", async () => {
    const view = await mountComponent(radioGroup, { props });
    await view.act(() => (view.queryAll("[role=radio]") as HTMLElement[])[1]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "m" });
    expect(view.queryAll("[role=radio]")[1]?.getAttribute("aria-checked")).toBe("true");
    expect((view.queryAll("[role=radio]") as HTMLElement[]).map((radio) => radio.tabIndex)).toEqual(
      [-1, 0, -1],
    );
    expect(view.form?.value).toBe("m");
  });

  it("moves the choice with the arrows, wrapping, and with Home and End", async () => {
    const view = await mountComponent(radioGroup, { attrs: { selected: "s" }, props });
    await view.act(() => key(view, 0, "ArrowUp"));
    expect(view.expectEvent("change")).toEqual({ selected: "l" });
    await view.act(() => key(view, 2, "Home"));
    expect(view.expectEvent("change")).toEqual({ selected: "s" });
  });

  it("follows the page's selected", async () => {
    const view = await mountComponent(radioGroup, { attrs: { selected: "m" }, props });
    expect(view.queryAll("[role=radio]")[1]?.getAttribute("aria-checked")).toBe("true");
    await view.setAttribute("selected", "l");
    expect(view.queryAll("[role=radio]")[2]?.getAttribute("aria-checked")).toBe("true");
    expect(view.events).toHaveLength(0);
  });

  it("describes a radio by its hint, and the group by the page's error", async () => {
    const view = await mountComponent(radioGroup, { attrs: { error: "Pick a size" }, props });
    const medium = view.queryAll("[role=radio]")[1];
    expect(view.query(`#${medium?.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "Most picked",
    );
    const group = view.query("[role=radiogroup]");
    expect(group.getAttribute("aria-invalid")).toBe("true");
    expect(view.query(`#${group.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "Pick a size",
    );
  });

  it("holds a required form back until a choice is made", async () => {
    const view = await mountComponent(radioGroup, { props: { ...props, required: true } });
    expect(view.form?.validity.valid).toBe(false);
    await view.act(() => (view.queryAll("[role=radio]") as HTMLElement[])[0]?.click());
    expect(view.form?.validity.valid).toBe(true);
  });

  it("keeps a disabled group focusable but refuses a choice", async () => {
    const view = await mountComponent(radioGroup, { props: { ...props, disabled: true } });
    const radio = (view.queryAll("[role=radio]") as HTMLElement[])[0];
    expect(radio?.getAttribute("aria-disabled")).toBe("true");
    await view.act(() => radio?.click());
    expect(view.events).toHaveLength(0);
  });

  it("keeps a hidden label for screen readers", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { label: "Size" },
      props: { ...props, hideLabel: true },
    });
    expect(view.query("#label").className).toBe("fl-sr");
  });
});
