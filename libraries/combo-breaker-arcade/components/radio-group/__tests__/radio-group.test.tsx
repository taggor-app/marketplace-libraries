import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import radioGroup from "../src/index";

afterEach(cleanup);

const OPTIONS = JSON.stringify([
  { id: "easy", label: "Easy", hint: "Hints on." },
  { id: "normal", label: "Normal" },
  { id: "hard", label: "Hard" },
]);

const key = (target: Element, name: string) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));

describe("cb-radio-group", () => {
  it("is a radio group named by its title, each radio by its label and hint", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { options: OPTIONS, label: "Difficulty" },
    });
    const group = view.query("[role=radiogroup]");
    expect(view.query(`#${group.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Difficulty",
    );
    const radios = view.queryAll("[role=radio]");
    expect(radios).toHaveLength(3);
    expect(view.query(`#${radios[0]?.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Easy",
    );
    expect(view.query(`#${radios[0]?.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "Hints on.",
    );
  });

  it("keeps one tab stop: the chosen radio, or the first", async () => {
    const none = await mountComponent(radioGroup, { attrs: { options: OPTIONS } });
    expect(none.queryAll("[role=radio]").map((radio) => radio.tabIndex)).toEqual([0, -1, -1]);
    await cleanup();
    const view = await mountComponent(radioGroup, {
      attrs: { options: OPTIONS, selected: "hard" },
    });
    expect(view.queryAll("[role=radio]").map((radio) => radio.tabIndex)).toEqual([-1, -1, 0]);
    expect(view.query("[aria-checked=true]").textContent).toBe("Hard");
  });

  it("chooses on a press and with the arrow keys, wrapping, and emits change", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { options: OPTIONS, selected: "normal" },
    });
    await view.act(() => view.queryAll("[role=radio]")[0]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "easy" });
    await view.act(() => key(view.query("[role=radiogroup]"), "ArrowUp"));
    expect(view.expectEvent("change")).toEqual({ selected: "hard" });
    await view.act(() => key(view.query("[role=radiogroup]"), "Home"));
    expect(view.query("[aria-checked=true] .name").textContent).toBe("Easy");
  });

  it("follows the page's `selected` without emitting", async () => {
    const view = await mountComponent(radioGroup, { attrs: { options: OPTIONS } });
    await view.setAttribute("selected", "normal");
    expect(view.query("[aria-checked=true]").textContent).toBe("Normal");
    expect(view.events).toHaveLength(0);
  });

  it("submits the chosen id, and a required group holds its form back", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { options: OPTIONS, required: "" },
    });
    expect(view.form?.value).toBeNull();
    expect(view.form?.validationMessage).toBe("Choose an option.");
    await view.act(() => view.queryAll("[role=radio]")[1]?.click());
    expect(view.form?.value).toBe("normal");
    expect(view.form?.validationMessage).toBe("");
  });

  it("stays focusable but refuses every choice while disabled", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { options: OPTIONS, disabled: "", error: "Not now." },
    });
    expect(view.query("[role=radiogroup]").getAttribute("aria-disabled")).toBe("true");
    await view.act(() => view.queryAll("[role=radio]")[2]?.click());
    expect(view.events).toHaveLength(0);
    expect(view.query("[role=alert]").textContent).toBe("Not now.");
  });

  it("lays the radios along a line, and can keep the title for screen readers only", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { options: OPTIONS, label: "Mode", layout: "row", "hide-label": "" },
    });
    expect(view.query(".group").classList.contains("row")).toBe(true);
    expect(view.query("#label").classList.contains("cb-sr")).toBe(true);
  });
});
