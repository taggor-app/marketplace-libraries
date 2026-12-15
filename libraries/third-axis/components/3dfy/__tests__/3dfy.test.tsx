import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { previewProps } from "#test/preview";

import { taWorkshop } from "../../../shared/dom/workshop";
import threeDfy from "../src/index";

afterEach(cleanup);

const card = () => {
  const article = document.createElement("article");
  article.innerHTML = `<h2>Nimbus</h2><button type="button">Add to cart</button>`;
  return article;
};

const objectOf = (host: HTMLElement) =>
  [...taWorkshop().objects].find((object) => object.elements.host === host);

describe("ta-3dfy", () => {
  it("shows the content as it is, in its default slot", async () => {
    const view = await mountComponent(threeDfy, { slots: { default: card() } });
    expect(view.failures).toEqual([]);
    expect(view.query("slot").getAttribute("name")).toBeNull();
    const button = view.element.querySelector("button");
    expect(button?.textContent).toBe("Add to cart");
    // The content is the page's own element, not a copy of it.
    expect(button?.getRootNode()).toBe(document);
  });

  it("hides everything it draws from assistive technology and from the pointer's reach", async () => {
    const view = await mountComponent(threeDfy, { slots: { default: card() } });
    for (const name of [".frame", ".edge", ".lights"]) {
      expect(view.query(name).getAttribute("aria-hidden")).toBe("true");
    }
    expect(view.queryAll("canvas")).toHaveLength(1);
    expect(view.query(".frame").contains(view.query("canvas"))).toBe(true);
    // Nothing it adds can take focus.
    expect(view.shadowRoot.querySelectorAll("button, a, input, [tabindex]")).toHaveLength(0);
  });

  it("draws the body behind the content and the light over it", async () => {
    const view = await mountComponent(threeDfy, { slots: { default: card() } });
    expect([...view.query(".scene").children].map((child) => child.className)).toEqual([
      "frame",
      "object",
    ]);
    expect([...view.query(".object").children].map((child) => child.localName)).toEqual([
      "div",
      "slot",
      "div",
    ]);
  });

  it("joins the page's workshop, and leaves it with the page", async () => {
    const view = await mountComponent(threeDfy, { slots: { default: card() } });
    expect(objectOf(view.element)).toBeDefined();
    const before = taWorkshop().objects.size;
    await view.unmount();
    expect(taWorkshop().objects.size).toBe(before - 1);
  });

  it("holds the bottom view, tilts with the pointer and chooses its own depth by default", async () => {
    const view = await mountComponent(threeDfy, { slots: { default: card() } });
    expect(objectOf(view.element)?.config).toEqual({
      view: "bottom",
      motion: "tilt",
      thickness: 0,
      material: "satin",
      relief: 1,
      shadow: 1,
    });
  });

  it("passes what it is asked to be to its object, and again when that changes", async () => {
    const view = await mountComponent(threeDfy, {
      attrs: { view: "top-left", motion: "none", thickness: "40", material: "glass", shadow: "0" },
      slots: { default: card() },
    });
    expect(objectOf(view.element)?.config).toMatchObject({
      view: "top-left",
      motion: "none",
      thickness: 40,
      material: "glass",
      shadow: 0,
    });
    await view.setAttribute("view", "right");
    expect(objectOf(view.element)?.config.view).toBe("right");
  });

  it("holds its content until it is ready, and is ready within its wait whatever happens", async () => {
    const view = await mountComponent(threeDfy, { slots: { default: card() } });
    expect(view.query(".scene").hasAttribute("data-wait")).toBe(true);
    // Nothing can be drawn here (no layout, no WebGL): the wait runs out.
    await new Promise((done) => setTimeout(done, 700));
    expect(view.query(".scene").hasAttribute("data-wait")).toBe(false);
    expect(view.expectEvent("ready")).toEqual({ drawn: "none" });
    expect(view.events.filter((event) => event.name === "ready")).toHaveLength(1);
  });

  it("mounts with its preview", async () => {
    const view = await mountComponent(threeDfy, { props: previewProps("ta-3dfy") });
    expect(view.failures).toEqual([]);
  });
});
