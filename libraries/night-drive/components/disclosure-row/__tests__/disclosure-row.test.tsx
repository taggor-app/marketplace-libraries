import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import disclosureRow from "../src/index";

afterEach(cleanup);

describe("nd-disclosure-row", () => {
  it("follows the disclosure pattern: a heading button tied to a labelled region", async () => {
    const view = await mountComponent(disclosureRow, {
      attrs: { heading: "Can I return an item?", text: "Yes, within 30 days." },
    });
    const control = view.query("h3 button");
    expect(control.textContent).toBe("Can I return an item?");
    expect(control.getAttribute("aria-expanded")).toBe("false");
    const panel = view.query(`#${control.getAttribute("aria-controls") ?? ""}`);
    expect(panel.getAttribute("role")).toBe("region");
    expect(panel.getAttribute("aria-labelledby")).toBe(control.id);
    expect(panel.textContent).toBe("Yes, within 30 days.");
  });

  it("opens and closes on a press, emitting toggle", async () => {
    const view = await mountComponent(disclosureRow);
    await view.act(() => view.query("button").click());
    expect(view.query("button").getAttribute("aria-expanded")).toBe("true");
    expect(view.query(".root").classList.contains("open")).toBe(true);
    await view.act(() => view.query("button").click());
    expect(view.events.map((event) => event.detail)).toEqual([{ open: true }, { open: false }]);
  });

  it("follows `open` from the page without emitting", async () => {
    const view = await mountComponent(disclosureRow, { attrs: { open: "" } });
    expect(view.query("button").getAttribute("aria-expanded")).toBe("true");
    await view.setAttribute("open", null);
    expect(view.query("button").getAttribute("aria-expanded")).toBe("false");
    expect(view.events).toHaveLength(0);
  });

  it("declares that focusing the element focuses its button", () => {
    expect(disclosureRow.manifest.delegatesFocus).toBe(true);
  });

  it("shows content written inside it in place of its text", async () => {
    const view = await mountComponent(disclosureRow, { attrs: { text: "Plain answer" } });
    expect(view.query(".text slot p").textContent).toBe("Plain answer");
    const answer = document.createElement("p");
    answer.innerHTML = 'Rich <a href="/returns">answer</a>';
    const rich = await mountComponent(disclosureRow, {
      attrs: { text: "Plain answer" },
      slots: { default: answer },
    });
    const slot = rich.query(".text slot") as HTMLSlotElement;
    expect(slot.assignedElements()).toEqual([answer]);
  });
});
