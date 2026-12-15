import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { typeInto } from "#test/events";
import { child, registerChildren } from "#test/children";
import checkList from "../../../pieces/check-list/src/index";
import priceTag from "../../../pieces/price-tag/src/index";
import rangeSlider from "../../../pieces/range-slider/src/index";
import planSlider from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(checkList, priceTag, rangeSlider));
afterEach(cleanup);

const tiers = [
  { id: "solo", name: "Solo", upTo: 1000, price: 5, features: ["One site"] },
  { id: "team", name: "Team", upTo: 5000, price: 20, features: ["Five sites", "Reports"] },
  { id: "org", name: "Org", upTo: 20000, price: 60, features: ["Twenty sites", "Reports"] },
];
const input = (root: ShadowRoot) =>
  child(root, "nd-range-slider").shadowRoot.querySelector("input") as HTMLInputElement;
const slide = (root: ShadowRoot, value: number) => {
  const control = input(root);
  typeInto(control, String(value));
};
const spokenPrice = (root: ShadowRoot) =>
  child(root, "nd-price-tag").shadowRoot.querySelector(".nd-sr")?.textContent;
const lines = (root: ShadowRoot) =>
  Array.from(
    child(root, "nd-check-list").shadowRoot.querySelectorAll("li"),
    (line) => line.textContent,
  );

describe("nd-plan-slider", () => {
  it("starts on the second tier, with its name, usage, price and features", async () => {
    const view = await mountComponent(planSlider, { attrs: { unit: "visits" }, props: { tiers } });
    expect(view.query("section").getAttribute("aria-label")).toBe("Plan by usage");
    expect(view.query("h3").textContent).toBe("Team");
    expect(view.query(".up").textContent).toBe("Up to 5,000 visits a month");
    expect(spokenPrice(view.shadowRoot)).toBe("$20 per month");
    expect(lines(view.shadowRoot)).toEqual(["Five sites", "Reports"]);
  });

  it("is a slider with one stop per tier that reads the tier as a sentence", async () => {
    const view = await mountComponent(planSlider, { attrs: { unit: "visits" }, props: { tiers } });
    const control = input(view.shadowRoot);
    expect([control.min, control.max, control.step, control.value]).toEqual(["0", "2", "1", "1"]);
    expect(control.getAttribute("aria-label")).toBe("Monthly visits");
    expect(control.getAttribute("aria-valuetext")).toBe("Team: up to 5,000 visits, $20 per month");
  });

  it("moves to another tier: everything follows, and it emits change", async () => {
    const view = await mountComponent(planSlider, { props: { tiers } });
    await view.act(() => slide(view.shadowRoot, 2));
    expect(view.expectEvent("change")).toEqual({ selected: "org", price: 60 });
    expect(view.query("h3").textContent).toBe("Org");
    expect(spokenPrice(view.shadowRoot)).toBe("$60 per month");
    expect(lines(view.shadowRoot)).toEqual(["Twenty sites", "Reports"]);
    expect(view.queryAll(".marks li").map((mark) => mark.className)).toEqual(["", "", "on"]);
  });

  it("starts on the tier it is given, in the currency of the page", async () => {
    const view = await mountComponent(planSlider, {
      attrs: { selected: "solo", currency: "EUR" },
      props: { tiers },
    });
    expect(view.query("h3").textContent).toBe("Solo");
    expect(spokenPrice(view.shadowRoot)).toBe("€5 per month");
  });

  it("labels the stops with short numbers, for sighted visitors only", async () => {
    const view = await mountComponent(planSlider, { props: { tiers } });
    expect(view.query(".marks").getAttribute("aria-hidden")).toBe("true");
    expect(view.queryAll(".marks li").map((mark) => mark.textContent)).toEqual(["1K", "5K", "20K"]);
  });

  it("draws no tiers until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(planSlider);
    expect(empty.queryAll(".marks li")).toHaveLength(0);
    const view = await mountComponent(planSlider, { props: previewProps("nd-plan-slider") });
    expect(view.queryAll(".marks li")).toHaveLength(4);
  });

  it("follows a new `selected` from the page without emitting", async () => {
    const view = await mountComponent(planSlider, {
      attrs: { selected: "solo" },
      props: { tiers },
    });
    await view.setAttribute("selected", "org");
    expect(view.query("h3").textContent).toBe("Org");
    expect(view.events).toHaveLength(0);
  });

  it("takes the site's own texts, with their placeholders filled", async () => {
    const view = await mountComponent(planSlider, {
      attrs: { unit: "Besuche" },
      props: { tiers, texts: { plan: "Tarif nach Nutzung", upTo: "Bis zu {n} {unit} im Monat" } },
    });
    expect(view.query("section").getAttribute("aria-label")).toBe("Tarif nach Nutzung");
    expect(view.query(".up").textContent).toBe("Bis zu 5,000 Besuche im Monat");
    // A text the site left out, or left blank, stays the component's own.
    await view.setProps({ texts: { plan: " " } });
    expect(view.query("section").getAttribute("aria-label")).toBe("Plan by usage");
    expect(view.query(".up").textContent).toBe("Up to 5,000 Besuche a month");
  });
});
