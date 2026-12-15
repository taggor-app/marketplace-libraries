import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { typeInto } from "#test/events";
import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import iconButton from "../../../pieces/icon-button/src/index";
import numberStepper from "../../../pieces/number-stepper/src/index";
import priceTag from "../../../pieces/price-tag/src/index";
import progressBar from "../../../pieces/progress-bar/src/index";
import textField from "../../../pieces/text-field/src/index";
import cartSummary from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() =>
  registerChildren(button, iconButton, numberStepper, priceTag, progressBar, textField),
);
afterEach(cleanup);

const props = {
  items: [
    { id: "book", name: "Notebook", price: 20, quantity: 2 },
    { id: "pen", name: "Pen", price: 10, quantity: 1 },
  ],
};
type View = Awaited<ReturnType<typeof mountComponent<typeof cartSummary>>>;
const stepper = (view: View, line: number) =>
  child(view.shadowRoot, "nd-number-stepper", line).shadowRoot;
const total = (view: View) => view.query(".total dd .nd-sr").textContent;
const typeCode = (view: View, text: string) => {
  const input = child(view.shadowRoot, "nd-text-field").shadowRoot.querySelector("input");
  if (input === null) throw new Error("no code field");
  typeInto(input, text);
};
const applyCode = (view: View) =>
  child(view.query(".promo"), "nd-button").shadowRoot.querySelector("button")?.click();
const checkout = (view: View) =>
  child(view.shadowRoot, "nd-button.pay").shadowRoot.querySelector("button");

describe("nd-cart-summary", () => {
  it("is a section named by its title, with a stepper per line named after the line", async () => {
    const view = await mountComponent(cartSummary, { props });
    const section = view.query("section");
    expect(view.query(`#${section.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Your cart",
    );
    expect(view.queryAll("li.line")).toHaveLength(2);
    expect(
      Array.from(stepper(view, 0).querySelectorAll("button"), (step) =>
        step.getAttribute("aria-label"),
      ),
    ).toEqual(["Decrease Notebook", "Increase Notebook"]);
    expect(total(view)).toBe("$50.00");
    expect(view.query(".nd-chip").textContent).toBe("3 items");
  });

  it("recomputes the totals and emits change when a quantity changes", async () => {
    const view = await mountComponent(cartSummary, { props });
    await view.act(() => stepper(view, 1).querySelectorAll("button")[1]?.click());
    expect(total(view)).toBe("$60.00");
    expect(view.expectEvent("change")).toEqual({
      items: [
        { id: "book", quantity: 2 },
        { id: "pen", quantity: 2 },
      ],
      code: "",
      subtotal: 60,
      discount: 0,
      shipping: 0,
      tax: 0,
      total: 60,
    });
    expect(view.query("[role=status]").textContent).toContain("Total: $60.00");
  });

  it("shows the way to free shipping on a progress bar", async () => {
    const view = await mountComponent(cartSummary, {
      attrs: { "free-shipping-at": "100" },
      props,
    });
    expect(view.query(".ship p").textContent).toBe("$50.00 more for free shipping");
    const bar = child(view.shadowRoot, "nd-progress-bar").shadowRoot.querySelector(
      "[role=progressbar]",
    );
    expect(bar?.getAttribute("aria-label")).toBe("Progress to free shipping");
    expect(bar?.getAttribute("aria-valuenow")).toBe("50");
  });

  it("has no free shipping bar and no promo field unless the page asks for them", async () => {
    const view = await mountComponent(cartSummary, { props });
    expect(view.queryAll(".ship")).toHaveLength(0);
    expect(view.queryAll("nd-text-field")).toHaveLength(0);
  });

  it("shows every feature on the preview cart", async () => {
    const view = await mountComponent(cartSummary, { props: previewProps("nd-cart-summary") });
    expect(view.queryAll(".ship")).toHaveLength(1);
    expect(view.queryAll("nd-text-field")).toHaveLength(1);
  });

  it("shows the code the page applied, and removes it", async () => {
    const view = await mountComponent(cartSummary, {
      attrs: { promo: "" },
      props: { ...props, discount: { code: "WELCOME10", percent: 10 } },
    });
    expect(view.query(".code p").textContent).toBe("WELCOME1010% off");
    expect(total(view)).toBe("$45.00");
    expect(view.query("[role=status]").textContent).toContain("Code WELCOME10 applied: 10% off.");

    const remove = child(view.shadowRoot, "nd-icon-button").shadowRoot.querySelector("button");
    expect(remove?.getAttribute("aria-label")).toBe("Remove code WELCOME10");
    await view.act(() => remove?.click());
    expect(total(view)).toBe("$50.00");
    expect(view.expectEvent("change")).toMatchObject({ code: "", discount: 0 });
    expect(view.expectEvent("promo")).toEqual({ code: "" });
    expect(view.queryAll("nd-text-field")).toHaveLength(1);
  });

  it("sends nothing for an empty code", async () => {
    const view = await mountComponent(cartSummary, { attrs: { promo: "" }, props });
    typeCode(view, "   ");
    await view.act();
    await view.act(() => applyCode(view));
    expect(view.events).toHaveLength(0);
  });

  it("emits checkout with the cart, and not from an empty cart", async () => {
    const view = await mountComponent(cartSummary, { props });
    await view.act(() => checkout(view)?.click());
    expect(view.expectEvent("checkout")).toMatchObject({ total: 50, code: "" });

    const empty = await mountComponent(cartSummary, {
      props: { items: [{ id: "book", name: "Notebook", price: 20, quantity: 0 }] },
    });
    expect(checkout(empty)?.disabled).toBe(true);
    await empty.act(() => checkout(empty)?.click());
    expect(empty.events).toHaveLength(0);
  });

  it("sends the code to the page, and takes the page's answer", async () => {
    const view = await mountComponent(cartSummary, { attrs: { promo: "" }, props });
    typeCode(view, " spring ");
    await view.act();
    await view.act(() => applyCode(view));
    expect(view.expectEvent("promo")).toEqual({ code: "spring" });
    const apply = () => child(view.query(".promo"), "nd-button").shadowRoot.querySelector("button");
    expect(apply()?.getAttribute("aria-busy")).toBe("true");

    // The page refuses: its words show on the field and the button is free again.
    view.element.setAttribute("promo-error", "This code expired.");
    await view.act();
    const field = child(view.shadowRoot, "nd-text-field").shadowRoot;
    expect(field.querySelector(".msg.err")?.textContent).toBe("This code expired.");
    expect(apply()?.getAttribute("aria-busy")).not.toBe("true");

    // The page accepts another one, as a fixed amount.
    await view.setProps({ discount: { code: "SPRING", amount: 5 } });
    expect(view.query(".code p").textContent).toBe("SPRING$5.00 off");
    expect(total(view)).toBe("$45.00");

    const remove = child(view.shadowRoot, "nd-icon-button").shadowRoot.querySelector("button");
    await view.act(() => remove?.click());
    expect(view.events.at(-1)).toMatchObject({ name: "promo", detail: { code: "" } });
    expect(total(view)).toBe("$50.00");
  });

  it("adds shipping and tax as lines, and waives shipping at the threshold", async () => {
    const view = await mountComponent(cartSummary, {
      attrs: { shipping: "8", tax: "4.5", "free-shipping-at": "100" },
      props,
    });
    const rows = () =>
      view.queryAll(".sums div").map((row) => row.querySelector("dt")?.textContent ?? "");
    expect(rows()).toEqual(["Subtotal", "Shipping", "Tax", "Total"]);
    expect(total(view)).toBe("$62.50");
    for (let press = 0; press < 3; press += 1)
      await view.act(() => stepper(view, 0).querySelectorAll("button")[1]?.click());
    expect(view.queryAll(".sums div")[1]?.querySelector("dd")?.textContent).toBe("Free");
    expect(total(view)).toBe("$114.50");
  });

  it("shows a line's note under its name", async () => {
    const view = await mountComponent(cartSummary, {
      props: { items: [{ id: "tee", name: "Tee", price: 20, quantity: 1, note: "Size M" }] },
    });
    expect(view.queryAll(".each").map((line) => line.textContent)).toEqual([
      "Size M",
      "$20.00 each",
    ]);
  });
});
