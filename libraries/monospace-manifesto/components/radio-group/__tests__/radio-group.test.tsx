import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { key } from "#test/events";

import radioGroup from "../src/index";
import { indexOfValue, tabStop } from "../src/radios";

afterEach(cleanup);

const options = [
  { id: "monthly", label: "Monthly", hint: "Cancel any time." },
  { id: "yearly", label: "Yearly" },
  { id: "invoice", label: "Invoice" },
];

describe("indexOfValue and tabStop", () => {
  it("finds the chosen option and gives the tab stop to it, or to the first", () => {
    expect(indexOfValue(options, "yearly")).toBe(1);
    expect(indexOfValue(options, "none")).toBe(-1);
    expect(indexOfValue(options, undefined)).toBe(-1);
    expect(tabStop(1, 3)).toBe(1);
    expect(tabStop(-1, 3)).toBe(0);
    expect(tabStop(5, 3)).toBe(0);
  });
});

describe("mm-radio-group", () => {
  it("is a radio group named by its title, each radio described by its hint", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { label: "Billing" },
      props: { options },
    });
    const group = view.query("[role=radiogroup]");
    expect(view.query(`#${group.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Billing",
    );
    const radios = view.queryAll("[role=radio]");
    expect(radios.map((radio) => radio.querySelector(".name")?.textContent)).toEqual([
      "Monthly",
      "Yearly",
      "Invoice",
    ]);
    expect(view.query(`#${radios[0]?.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "Cancel any time.",
    );
    expect(radios[1]?.hasAttribute("aria-describedby")).toBe(false);
  });

  it("draws its marks as hidden characters, the state on the roles", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { selected: "yearly" },
      props: { options },
    });
    const marks = view.queryAll(".mark");
    expect(marks.map((mark) => mark.textContent)).toEqual(["( )", "(*)", "( )"]);
    expect(marks.every((mark) => mark.getAttribute("aria-hidden") === "true")).toBe(true);
    expect(
      view.queryAll("[role=radio]").map((radio) => radio.getAttribute("aria-checked")),
    ).toEqual(["false", "true", "false"]);
  });

  it("keeps one tab stop: the chosen radio, or the first", async () => {
    const view = await mountComponent(radioGroup, { props: { options } });
    expect(view.queryAll("[role=radio]").map((radio) => radio.tabIndex)).toEqual([0, -1, -1]);
    await view.setAttribute("selected", "invoice");
    expect(view.queryAll("[role=radio]").map((radio) => radio.tabIndex)).toEqual([-1, -1, 0]);
  });

  it("chooses on a press and with the arrow keys, and emits change", async () => {
    const view = await mountComponent(radioGroup, { props: { options } });
    await view.act(() => view.queryAll("[role=radio]")[1]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "yearly" });
    await view.act(() => key(view.queryAll("[role=radio]")[1] as Element, "ArrowDown"));
    expect(view.queryAll("[role=radio]")[2]?.getAttribute("aria-checked")).toBe("true");
    await view.act(() => key(view.queryAll("[role=radio]")[2] as Element, "ArrowDown"));
    expect(view.queryAll("[role=radio]")[0]?.getAttribute("aria-checked")).toBe("true");
    await view.act(() => key(view.queryAll("[role=radio]")[0] as Element, "End"));
    expect(view.queryAll("[role=radio]")[2]?.getAttribute("aria-checked")).toBe("true");
    expect(view.events).toHaveLength(4);
  });

  it("lays the radios out on a line with layout row", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { layout: "row" },
      props: { options },
    });
    expect(view.query(".list").classList.contains("row")).toBe(true);
  });

  it("keeps the title for screen readers only with hideLabel", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { label: "Billing", "hide-label": "" },
      props: { options },
    });
    expect(view.query("#label").classList.contains("mm-sr")).toBe(true);
  });

  it("submits the chosen id, and a required group holds its form back", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { required: "" },
      props: { options },
    });
    expect(view.form?.value).toBeNull();
    expect(view.form?.validationMessage).toBe("Choose an option.");
    await view.act(() => view.queryAll("[role=radio]")[0]?.click());
    expect(view.form?.value).toBe("monthly");
    expect(view.form?.validationMessage).toBe("");
  });

  it("says a missing choice in words once the visitor leaves the group", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { required: "" },
      props: { options },
    });
    expect(view.queryAll("[role=alert]")).toHaveLength(0);
    await view.act(() =>
      view
        .query("[role=radiogroup]")
        .dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null })),
    );
    expect(view.query("[role=alert]").textContent).toBe("Choose an option.");
    expect(view.query("[role=radiogroup]").getAttribute("aria-invalid")).toBe("true");
  });

  it("shows the page's error and hint", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { hint: "You can change it later." },
      props: { options },
    });
    expect(view.query(".mm-hint").textContent).toBe("You can change it later.");
    await view.setAttribute("error", "That plan is full.");
    expect(view.query("[role=alert]").textContent).toBe("That plan is full.");
  });

  it("refuses a choice while disabled", async () => {
    const view = await mountComponent(radioGroup, {
      attrs: { disabled: "" },
      props: { options },
    });
    await view.act(() => view.queryAll("[role=radio]")[1]?.click());
    expect(view.events).toHaveLength(0);
    expect(view.query("[role=radio]").getAttribute("aria-disabled")).toBe("true");
  });
});
