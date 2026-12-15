import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { key } from "#test/events";
import segmentedControl from "../src/index";
import { previewProps } from "#test/preview";

afterEach(cleanup);

const options = [
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly", badge: "Save 20%" },
];
const checked = (radios: HTMLElement[]) =>
  radios.map((radio) => radio.getAttribute("aria-checked"));

describe("fl-segmented-control", () => {
  it("is a radio group with the first option chosen, named generically until the page names it", async () => {
    const view = await mountComponent(segmentedControl, { props: { options } });
    const group = view.query("[role=radiogroup]");
    expect(group.getAttribute("aria-label")).toBe("Options");
    await view.setAttribute("texts", JSON.stringify({ label: "View" }));
    expect(group.getAttribute("aria-label")).toBe("View");
    const radios = view.queryAll("[role=radio]");
    expect(checked(radios)).toEqual(["true", "false"]);
    expect(radios.map((radio) => radio.tabIndex)).toEqual([0, -1]);
  });

  it("draws no options until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(segmentedControl);
    expect(empty.queryAll("[role=radio]")).toHaveLength(0);
    const view = await mountComponent(segmentedControl, {
      props: previewProps("fl-segmented-control"),
    });
    expect(view.queryAll("[role=radio]").map((radio) => radio.textContent)).toEqual([
      "Day",
      "Week",
      "Month",
      "Year",
    ]);
  });

  it("starts on the `selected` option and follows it when the page changes it", async () => {
    const view = await mountComponent(segmentedControl, {
      attrs: { selected: "yearly" },
      props: { options },
    });
    expect(checked(view.queryAll("[role=radio]"))).toEqual(["false", "true"]);
    await view.setAttribute("selected", "monthly");
    expect(checked(view.queryAll("[role=radio]"))).toEqual(["true", "false"]);
    expect(view.events).toHaveLength(0);
  });

  it("emits change when the visitor chooses another option, and not for the same one", async () => {
    const view = await mountComponent(segmentedControl, { props: { options } });
    const [first, second] = view.queryAll("[role=radio]");
    await view.act(() => second?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "yearly" });
    await view.act(() => second?.click());
    await view.act(() => first?.click());
    expect(view.events.map((event) => event.detail)).toEqual([
      { selected: "yearly" },
      { selected: "monthly" },
    ]);
  });

  it("moves the choice and the focus with the keyboard", async () => {
    const view = await mountComponent(segmentedControl, { props: { options } });
    const group = view.query("[role=radiogroup]");
    await view.act(() => key(group, "ArrowRight"));
    expect(view.expectEvent("change")).toEqual({ selected: "yearly" });
    expect(view.shadowRoot.activeElement?.textContent).toContain("Yearly");
    await view.act(() => key(group, "ArrowRight"));
    expect(view.expectEvent("change")).toEqual({ selected: "monthly" });
    await view.act(() => key(group, "End"));
    expect(view.expectEvent("change")).toEqual({ selected: "yearly" });
  });

  it("places the thumb under the chosen option", async () => {
    const view = await mountComponent(segmentedControl, {
      attrs: { selected: "yearly" },
      props: { options },
    });
    const track = view.query(".track");
    expect(track.style.getPropertyValue("--l")).toBe("50%");
    expect(track.style.getPropertyValue("--r")).toBe("0%");
  });

  it("shows an option's badge", async () => {
    const view = await mountComponent(segmentedControl, { props: { options } });
    expect(view.query(".badge").textContent).toBe("Save 20%");
  });

  it("sends change as an event that does not cross shadow roots", async () => {
    const view = await mountComponent(segmentedControl, { props: { options } });
    let composed: boolean | undefined;
    view.element.addEventListener("fl-segmented-control:change", (event) => {
      composed = event.composed;
    });
    await view.act(() => view.queryAll("[role=radio]")[1]?.click());
    expect(composed).toBe(false);
  });
});
