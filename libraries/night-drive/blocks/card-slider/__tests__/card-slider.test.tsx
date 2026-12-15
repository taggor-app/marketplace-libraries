import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { key } from "#test/events";
import { child, registerChildren } from "#test/children";
import iconButton from "../../../pieces/icon-button/src/index";
import cardSlider from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(iconButton));
afterEach(cleanup);

const cards = [
  { id: "a", title: "First", text: "One.", hue: 20 },
  { id: "b", title: "Second", text: "Two.", hue: 140 },
  { id: "c", title: "Third", text: "Three.", hue: 260 },
];
const arrow = (root: ShadowRoot, index: number) =>
  child(root, "nd-icon-button", index).shadowRoot.querySelector("button");

describe("nd-card-slider", () => {
  it("follows the carousel pattern: a named region, slides named by position, side slides hidden", async () => {
    const view = await mountComponent(cardSlider, {
      attrs: { label: "Trips", start: "2" },
      props: { cards },
    });
    const region = view.query("section");
    expect(region.getAttribute("aria-roledescription")).toBe("carousel");
    expect(region.getAttribute("aria-label")).toBe("Trips");
    const slides = view.queryAll("[aria-roledescription=slide]");
    expect(slides.map((slide) => slide.getAttribute("aria-label"))).toEqual([
      "1 of 3",
      "2 of 3",
      "3 of 3",
    ]);
    expect(slides.map((slide) => slide.getAttribute("aria-hidden"))).toEqual([
      "true",
      null,
      "true",
    ]);
    expect(view.query("[aria-live=polite]").textContent).toBe("Card 2 of 3: Second");
  });

  it("moves with the arrows, emits change and announces the card", async () => {
    const view = await mountComponent(cardSlider, { attrs: { start: "1" }, props: { cards } });
    await view.act(() => arrow(view.shadowRoot, 1)?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "b", index: 1 });
    expect(view.query("[aria-live=polite]").textContent).toBe("Card 2 of 3: Second");
    await view.act(() => arrow(view.shadowRoot, 0)?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "a", index: 0 });
  });

  it("disables an arrow at its end, without taking it out of reach", async () => {
    const view = await mountComponent(cardSlider, { attrs: { start: "1" }, props: { cards } });
    const previous = arrow(view.shadowRoot, 0);
    expect(previous?.getAttribute("aria-label")).toBe("Previous card");
    expect(previous?.getAttribute("aria-disabled")).toBe("true");
    expect(arrow(view.shadowRoot, 1)?.hasAttribute("aria-disabled")).toBe(false);
    await view.act(() => previous?.click());
    expect(view.events).toHaveLength(0);
  });

  it("moves with the arrow keys, Home and End", async () => {
    const view = await mountComponent(cardSlider, { attrs: { start: "1" }, props: { cards } });
    await view.act(() => key(view.query("section"), "End"));
    expect(view.expectEvent("change")).toEqual({ selected: "c", index: 2 });
    await view.act(() => key(view.query("section"), "ArrowLeft"));
    expect(view.expectEvent("change")).toEqual({ selected: "b", index: 1 });
  });

  it("brings a side card to the center when it is pressed", async () => {
    const view = await mountComponent(cardSlider, { attrs: { start: "1" }, props: { cards } });
    await view.act(() => view.queryAll(".card")[2]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "c", index: 2 });
  });

  it("draws no cards until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(cardSlider);
    expect(empty.queryAll("[aria-roledescription=slide]")).toHaveLength(0);
    const view = await mountComponent(cardSlider, { props: previewProps("nd-card-slider") });
    expect(view.queryAll("[aria-roledescription=slide]")).toHaveLength(5);
  });

  it("moves when the page calls next, previous or go, and emits change", async () => {
    const view = await mountComponent(cardSlider, { attrs: { start: "1" }, props: { cards } });
    const status = () => view.query("[aria-live=polite]").textContent;
    expect(await view.call("next")).toEqual({ ok: true });
    expect(status()).toBe("Card 2 of 3: Second");
    await view.call("go", { index: 2 });
    expect(status()).toBe("Card 3 of 3: Third");
    await view.call("next");
    expect(status()).toBe("Card 3 of 3: Third");
    await view.call("previous");
    expect(status()).toBe("Card 2 of 3: Second");
    await view.call("go", { index: 9 });
    expect(status()).toBe("Card 3 of 3: Third");
    expect(view.events.map((event) => event.detail)).toEqual([
      { selected: cards[1]?.id, index: 1 },
      { selected: cards[2]?.id, index: 2 },
      { selected: cards[1]?.id, index: 1 },
      { selected: cards[2]?.id, index: 2 },
    ]);
  });

  it("starts at `start` even when the cards come after it, and only then follows the visitor", async () => {
    const view = await mountComponent(cardSlider, { attrs: { start: "3" } });
    await view.setProps({ cards });
    expect(view.query("[aria-live=polite]").textContent).toBe("Card 3 of 3: Third");
    await view.setAttribute("start", "1");
    expect(view.query("[aria-live=polite]").textContent).toBe("Card 3 of 3: Third");
  });

  it("shows a card's image and links its title", async () => {
    const view = await mountComponent(cardSlider, {
      attrs: { start: "1" },
      props: {
        cards: [
          {
            id: "a",
            title: "First",
            image: "/img/a.jpg",
            alt: "A",
            link: "/plans/a",
          },
          { id: "b", title: "Second" },
        ],
      },
    });
    const [first, second] = view.queryAll(".card");
    expect(first?.querySelector("img")?.getAttribute("alt")).toBe("A");
    expect(first?.querySelector("img")?.getAttribute("src")).toBe("/img/a.jpg");
    expect(first?.querySelector("h3 a")?.getAttribute("href")).toBe("/plans/a");
    expect(second?.querySelector("img")).toBeNull();
    expect(second?.querySelector("a")).toBeNull();
  });
});
