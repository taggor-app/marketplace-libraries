import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../button/src/index";
import checkList from "../../check-list/src/index";
import planCard from "../../plan-card/src/index";
import priceTag from "../../price-tag/src/index";
import segmentedControl from "../../segmented-control/src/index";
import pricingPlans from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(button, checkList, planCard, priceTag, segmentedControl));
afterEach(cleanup);

const plans = [
  { id: "solo", name: "Solo", monthly: 10, yearly: 8, features: ["One seat"] },
  {
    id: "team",
    name: "Team",
    monthly: 40,
    yearly: 30,
    featured: true,
    link: "https://example.com/team",
  },
];

/** The price a plan card reads to a screen reader. */
const priceOfCard = (root: ShadowRoot, index: number): string | null | undefined =>
  child(child(root, "nd-plan-card", index).shadowRoot, "nd-price-tag").shadowRoot.querySelector(
    ".nd-sr",
  )?.textContent;
const radios = (root: ShadowRoot): HTMLElement[] =>
  Array.from(
    child(root, "nd-segmented-control").shadowRoot.querySelectorAll<HTMLElement>("[role=radio]"),
  );
const cardButton = (root: ShadowRoot, index: number): HTMLElement | null =>
  child(child(root, "nd-plan-card", index).shadowRoot, "nd-button").shadowRoot.querySelector(
    "button, a",
  );

describe("nd-pricing-plans", () => {
  it("draws no plans until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(pricingPlans);
    expect(empty.queryAll("nd-plan-card")).toHaveLength(0);
    const view = await mountComponent(pricingPlans, { props: previewProps("nd-pricing-plans") });
    expect(view.query("section").getAttribute("aria-label")).toBe("Plans");
    expect(view.queryAll("nd-plan-card")).toHaveLength(3);
    expect(priceOfCard(view.shadowRoot, 0)).toBe("$12 /mo");
    expect(radios(view.shadowRoot).map((radio) => radio.getAttribute("aria-checked"))).toEqual([
      "false",
      "true",
    ]);
  });

  it("draws one card per plan of the page, with the featured one marked", async () => {
    const view = await mountComponent(pricingPlans, { props: { plans } });
    expect(view.queryAll("nd-plan-card")).toHaveLength(2);
    const team = child(view.shadowRoot, "nd-plan-card", 1).shadowRoot;
    expect(team.querySelector("h3")?.textContent).toBe("TeamMost popular");
    expect(team.querySelector(".card")?.classList.contains("hot")).toBe(true);
    expect(cardButton(view.shadowRoot, 1)?.getAttribute("href")).toBe("https://example.com/team");
  });

  it("advertises the best yearly saving on the switch, as up to when plans save differently", async () => {
    const view = await mountComponent(pricingPlans, { props: { plans } });
    expect(radios(view.shadowRoot)[1]?.textContent).toBe("YearlySave up to 25%");
  });

  it("advertises the saving plainly when every plan saves the same", async () => {
    const same = [
      { id: "solo", name: "Solo", monthly: 10, yearly: 8 },
      { id: "team", name: "Team", monthly: 40, yearly: 32 },
    ];
    const view = await mountComponent(pricingPlans, { props: { plans: same } });
    expect(radios(view.shadowRoot)[1]?.textContent).toBe("YearlySave 20%");
  });

  it("starts on the period it is given", async () => {
    const view = await mountComponent(pricingPlans, {
      attrs: { selected: "monthly" },
      props: { plans },
    });
    expect(priceOfCard(view.shadowRoot, 0)).toBe("$10 /mo");
  });

  it("changes every price and emits change when the visitor moves the switch", async () => {
    const view = await mountComponent(pricingPlans, { props: { plans } });
    expect(priceOfCard(view.shadowRoot, 1)).toBe("$30 /mo");
    await view.act(() => radios(view.shadowRoot)[0]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "monthly" });
    expect(priceOfCard(view.shadowRoot, 0)).toBe("$10 /mo");
    expect(priceOfCard(view.shadowRoot, 1)).toBe("$40 /mo");
    expect(
      child(view.shadowRoot, "nd-plan-card").shadowRoot.querySelector(".note")?.textContent,
    ).toBe("Billed every month");
  });

  it("emits select with the plan and the period", async () => {
    const view = await mountComponent(pricingPlans, { props: { plans } });
    await view.act(() => cardButton(view.shadowRoot, 0)?.click());
    expect(view.expectEvent("select")).toEqual({ plan: "solo", period: "yearly" });
  });

  it("does not leak its children's events to the page", async () => {
    const view = await mountComponent(pricingPlans, { props: { plans } });
    const heard: string[] = [];
    for (const name of ["nd-button:press", "nd-plan-card:select", "nd-segmented-control:change"])
      document.addEventListener(name, () => heard.push(name));
    await view.act(() => cardButton(view.shadowRoot, 0)?.click());
    await view.act(() => radios(view.shadowRoot)[0]?.click());
    expect(heard).toEqual([]);
    expect(view.events.map((event) => event.name)).toEqual(["select", "change"]);
  });

  it("uses the currency and the button text of the page", async () => {
    const view = await mountComponent(pricingPlans, {
      attrs: { currency: "EUR", texts: JSON.stringify({ cta: "Start" }) },
      props: { plans },
    });
    expect(priceOfCard(view.shadowRoot, 0)).toBe("€8 /mo");
    expect(cardButton(view.shadowRoot, 0)?.textContent).toBe("Start");
  });

  it("staggers the cards", async () => {
    const view = await mountComponent(pricingPlans, { props: { plans } });
    expect(
      view.queryAll("nd-plan-card").map((card) => card.style.getPropertyValue("--nd-i")),
    ).toEqual(["0", "1"]);
  });

  it("follows a new period from the page without emitting", async () => {
    const view = await mountComponent(pricingPlans, {
      attrs: { selected: "monthly" },
      props: { plans },
    });
    await view.setAttribute("selected", "yearly");
    expect(priceOfCard(view.shadowRoot, 1)).toBe("$30 /mo");
    expect(view.events).toHaveLength(0);
  });
});
