import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import priceTag from "../../../pieces/price-tag/src/index";
import segmentedControl from "../../../pieces/segmented-control/src/index";
import productCard from "../src/index";
import { ADDED_MS } from "../src/variant";

beforeAll(() => registerChildren(button, priceTag, segmentedControl));
afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

const props = {
  heading: "Field Mug",
  colors: [
    { id: "clay", label: "Clay", color: "#d9623b" },
    { id: "moss", label: "Moss", color: "#6f8f5a" },
  ],
  sizes: [
    { id: "s", label: "Small" },
    { id: "l", label: "Large", extra: 20 },
  ],
};
type View = Awaited<ReturnType<typeof mountComponent<typeof productCard>>>;
const price = (view: View) =>
  child(view.shadowRoot, "nd-price-tag").shadowRoot.querySelector(".nd-sr")?.textContent;
const sizes = (view: View) =>
  Array.from(
    child(view.shadowRoot, "nd-segmented-control").shadowRoot.querySelectorAll<HTMLElement>(
      "[role=radio]",
    ),
  );
const add = (view: View) => child(view.shadowRoot, "nd-button").shadowRoot.querySelector("button");

describe("nd-product-card", () => {
  it("is an article named by the product, with a described picture and a spoken price", async () => {
    const view = await mountComponent(productCard, {
      attrs: { price: "50" },
      props: { ...props, heading: "Pebble" },
    });
    expect(view.query("article").getAttribute("aria-label")).toBe("Pebble");
    expect(view.query("svg[role=img]").getAttribute("aria-label")).toBe("Pebble in Clay");
    expect(price(view)).toBe("Price: $50");
  });

  it("offers the colors as a named radio group of named swatches", async () => {
    const view = await mountComponent(productCard, { props });
    const group = view.query("[role=radiogroup]");
    expect(group.getAttribute("aria-label")).toBe("Color");
    const swatches = view.queryAll("[role=radio]");
    expect(swatches.map((swatch) => swatch.getAttribute("aria-label"))).toEqual(["Clay", "Moss"]);
    expect(swatches.map((swatch) => swatch.getAttribute("aria-checked"))).toEqual([
      "true",
      "false",
    ]);
  });

  it("recolors the picture and emits change when a color is chosen", async () => {
    const view = await mountComponent(productCard, { attrs: { price: "50" }, props });
    await view.act(() => view.queryAll("[role=radio]")[1]?.click());
    expect(view.query("article").style.getPropertyValue("--color")).toBe("#6f8f5a");
    expect(view.query("svg[role=img]").getAttribute("aria-label")).toContain("Moss");
    expect(view.expectEvent("change")).toEqual({ color: "moss", size: "s", price: 50 });
  });

  it("adds what a color costs to the price", async () => {
    const view = await mountComponent(productCard, {
      attrs: { price: "50" },
      props: {
        ...props,
        colors: [
          { id: "clay", label: "Clay", color: "#d9623b" },
          { id: "gold", label: "Gold", color: "#c9a227", extra: 15 },
        ],
      },
    });
    await view.act(() => view.queryAll("[role=radio]")[1]?.click());
    expect(price(view)).toBe("Price: $65");
    expect(view.expectEvent("change")).toEqual({ color: "gold", size: "s", price: 65 });
  });

  it("changes the price with the size, and emits change", async () => {
    const view = await mountComponent(productCard, { attrs: { price: "50" }, props });
    await view.act(() => sizes(view)[1]?.click());
    expect(price(view)).toBe("Price: $70");
    expect(view.expectEvent("change")).toEqual({ color: "clay", size: "l", price: 70 });
  });

  it("emits add with the variant and confirms on the button", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await mountComponent(productCard, { attrs: { price: "50" }, props });
    await view.act(() => add(view)?.click());
    expect(view.expectEvent("add")).toEqual({ color: "clay", size: "s", price: 50 });
    expect(add(view)?.className).toContain("done");
    expect(view.query("[role=status]").textContent).toBe("Added");
    expect(view.queryAll(".bag")).toHaveLength(0);
    await view.act(() => {
      vi.advanceTimersByTime(ADDED_MS);
    });
    expect(add(view)?.className).not.toContain("done");
  });

  it("never puts a color that is not a hex color into a style", async () => {
    const view = await mountComponent(productCard, {
      props: { colors: [{ id: "x", label: "X", color: "red;}" }], sizes: props.sizes },
    });
    expect(view.query("article").style.getPropertyValue("--color")).toBe("");
  });

  it("hides the size switch when there is one size", async () => {
    const view = await mountComponent(productCard, {
      props: { colors: props.colors, sizes: [{ id: "one", label: "One size" }] },
    });
    expect(view.queryAll("nd-segmented-control")).toHaveLength(0);
  });

  it("draws the rest without a product name: no heading, a picture named by its color", async () => {
    const view = await mountComponent(productCard, { props: { colors: props.colors } });
    expect(view.query("article").childElementCount).toBeGreaterThan(0);
    expect(view.queryAll(".name")).toHaveLength(0);
    expect(view.query("article").hasAttribute("aria-label")).toBe(false);
    expect(view.query("svg[role=img]").getAttribute("aria-label")).toMatch(/^The product in /);
  });
});
