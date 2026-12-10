import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../button/src/index";
import checkList from "../../check-list/src/index";
import priceTag from "../../price-tag/src/index";
import planCard from "../src/index";

beforeAll(() => registerChildren(button, checkList, priceTag));
afterEach(cleanup);

const props = { features: ["5 sites", "Priority replies"] };
const attrs = { heading: "Growth", blurb: "For a site that sells", amount: "29", per: "/mo" };

describe("nd-plan-card", () => {
  it("shows the plan's name and pitch", async () => {
    const view = await mountComponent(planCard, { attrs, props });
    expect(view.query("h3").textContent).toBe("Growth");
    expect(view.query(".blurb").textContent).toBe("For a site that sells");
    expect(view.failures).toHaveLength(0);
  });

  it("draws the price, the features and the button as child components", async () => {
    const view = await mountComponent(planCard, { attrs, props });
    const price = child(view.shadowRoot, "nd-price-tag");
    expect(price.shadowRoot.querySelector(".nd-sr")?.textContent).toBe("$29 /mo");
    const list = child(view.shadowRoot, "nd-check-list");
    expect(list.shadowRoot.querySelectorAll("li")).toHaveLength(2);
    expect(list.shadowRoot.querySelector("ul")?.getAttribute("aria-label")).toBe(
      "Included in Growth",
    );
    const action = child(view.shadowRoot, "nd-button");
    expect(action.shadowRoot.querySelector("button")?.textContent).toBe("Choose Growth");
  });

  it("emits select with the plan's name and price when its button is pressed", async () => {
    const view = await mountComponent(planCard, { attrs, props });
    await view.act(() =>
      child(view.shadowRoot, "nd-button").shadowRoot.querySelector("button")?.click(),
    );
    expect(view.expectEvent("select")).toEqual({ heading: "Growth", amount: 29 });
    expect(view.events).toHaveLength(1);
  });

  it("uses the button text and the link it is given", async () => {
    const view = await mountComponent(planCard, {
      attrs: {
        ...attrs,
        texts: JSON.stringify({ cta: "Start free" }),
        link: "https://example.com/buy",
      },
      props,
    });
    const anchor = child(view.shadowRoot, "nd-button").shadowRoot.querySelector("a");
    expect(anchor?.textContent).toBe("Start free");
    expect(anchor?.getAttribute("href")).toBe("https://example.com/buy");
  });

  it("marks a featured plan: ring, badge and a solid button", async () => {
    const plain = await mountComponent(planCard, { attrs, props });
    expect(plain.queryAll(".ring")).toHaveLength(0);
    expect(child(plain.shadowRoot, "nd-button").shadowRoot.querySelector(".btn")?.className).toBe(
      "btn outline",
    );
    await plain.unmount();

    const hot = await mountComponent(planCard, {
      attrs: { ...attrs, featured: "", badge: "Most popular" },
      props,
    });
    expect(hot.query(".card").classList.contains("hot")).toBe(true);
    expect(hot.queryAll(".ring")).toHaveLength(1);
    expect(hot.query(".badge").textContent).toBe("Most popular");
    expect(child(hot.shadowRoot, "nd-button").shadowRoot.querySelector(".btn")?.className).toBe(
      "btn",
    );
  });

  it("passes a new price down to the price tag", async () => {
    const view = await mountComponent(planCard, { attrs, props });
    await view.setAttribute("amount", "36");
    expect(
      child(view.shadowRoot, "nd-price-tag").shadowRoot.querySelector(".nd-sr")?.textContent,
    ).toBe("$36 /mo");
  });

  it("keeps fallback text inside each child tag, for a child that never loads", async () => {
    const view = await mountComponent(planCard, { attrs, props });
    expect(view.query("nd-button").textContent).toBe("Choose Growth");
    expect(view.query("nd-check-list").textContent).toBe("5 sites · Priority replies");
    expect(view.query("nd-price-tag").textContent).toBe("$29 /mo");
  });
});
