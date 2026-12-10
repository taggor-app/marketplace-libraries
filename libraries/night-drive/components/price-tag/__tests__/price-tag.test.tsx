import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import priceTag from "../src/index";

afterEach(cleanup);

const spoken = (root: ShadowRoot): string => root.querySelector(".nd-sr")?.textContent ?? "";

describe("nd-price-tag", () => {
  it("shows a whole price without decimals, the symbol apart from the digits", async () => {
    const view = await mountComponent(priceTag, { attrs: { amount: "29" } });
    expect(spoken(view.shadowRoot)).toBe("$29");
    expect(view.query(".nd-unit.before").textContent).toBe("$");
    expect(view.queryAll(".nd-roll i")).toHaveLength(2);
  });

  it("gives a price with cents two decimals", async () => {
    const view = await mountComponent(priceTag, { attrs: { amount: "9.5" } });
    expect(spoken(view.shadowRoot)).toBe("$9.50");
  });

  it("uses the decimals it is given", async () => {
    const view = await mountComponent(priceTag, { attrs: { amount: "29", decimals: "2" } });
    expect(spoken(view.shadowRoot)).toBe("$29.00");
  });

  it("puts the symbol where the language puts it", async () => {
    document.documentElement.lang = "pt-BR";
    try {
      const view = await mountComponent(priceTag, { attrs: { amount: "49.9", currency: "BRL" } });
      expect(spoken(view.shadowRoot)).toBe("R$ 49,90");
      expect(view.query(".nd-unit.before").textContent).toBe("R$");
    } finally {
      document.documentElement.lang = "";
    }
  });

  it("adds the text after the price, and reads it", async () => {
    const view = await mountComponent(priceTag, { attrs: { amount: "12", per: "/mo" } });
    expect(view.query(".per").textContent).toBe("/mo");
    expect(spoken(view.shadowRoot)).toBe("$12 /mo");
  });

  it("reads the label it is given instead", async () => {
    const view = await mountComponent(priceTag, {
      attrs: { amount: "12", per: "/mo", label: "12 dollars per month" },
    });
    expect(spoken(view.shadowRoot)).toBe("12 dollars per month");
  });

  it("applies the size", async () => {
    const view = await mountComponent(priceTag, { attrs: { amount: "12", size: "xl" } });
    expect(view.query(".price").classList.contains("xl")).toBe(true);
  });
});
