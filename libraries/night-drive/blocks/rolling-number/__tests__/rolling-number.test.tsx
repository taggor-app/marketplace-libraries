import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { rollOffset } from "../../../shared/roll";
import rollingNumber from "../src/index";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

afterEach(cleanup);

/** The digit each column of the odometer rests on, with the other characters in place. */
const shown = (root: ShadowRoot): string =>
  Array.from(root.querySelectorAll(".nd-roll > *"), (cell) => {
    if (cell.tagName !== "I") return cell.textContent ?? "";
    const offset = /translateY\((-?[\d.]+)em\)/.exec(
      cell.querySelector("b")?.getAttribute("style") ?? "",
    )?.[1];
    const digit = DIGITS.find((value) => String(rollOffset(value)) === offset);
    return digit === undefined ? "?" : String(digit);
  }).join("");

describe("nd-rolling-number", () => {
  it("rolls each digit of the formatted amount", async () => {
    const view = await mountComponent(rollingNumber, { attrs: { amount: "1290" } });
    expect(shown(view.shadowRoot)).toBe("1,290");
    expect(view.query(".nd-sr").textContent).toBe("1,290");
    expect(view.query(".nd-roll").getAttribute("aria-hidden")).toBe("true");
  });

  it("rolls to a new amount", async () => {
    const view = await mountComponent(rollingNumber, { attrs: { amount: "9" } });
    await view.setAttribute("amount", "12");
    expect(shown(view.shadowRoot)).toBe("12");
  });

  it("formats a currency with the decimals asked", async () => {
    const view = await mountComponent(rollingNumber, {
      attrs: { amount: "49.9", format: "currency", currency: "EUR", decimals: "2" },
    });
    expect(shown(view.shadowRoot)).toBe("€49.90");
  });

  it("rolls a text written by the page, and reads the label it is given", async () => {
    const view = await mountComponent(rollingNumber, {
      attrs: { text: "R$ 49,90", label: "49 reais e 90 centavos" },
    });
    expect(shown(view.shadowRoot)).toBe("R$ 49,90");
    expect(view.query(".nd-sr").textContent).toBe("49 reais e 90 centavos");
  });

  it("follows the page's language", async () => {
    document.documentElement.lang = "pt-BR";
    try {
      const view = await mountComponent(rollingNumber, { attrs: { amount: "1290.5" } });
      expect(shown(view.shadowRoot)).toBe("1.290,5");
    } finally {
      document.documentElement.lang = "";
    }
  });
});
