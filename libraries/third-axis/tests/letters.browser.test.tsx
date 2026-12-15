/**
 * Text alone: the letters themselves are the object. No slab is drawn behind them, their depth is
 * a stack of shadows that leans toward the side the view shows, and the text stays the page's own
 * text. Only a browser lays text out and resolves its shadows, so this runs in Chromium.
 */
import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import threeDfy from "../components/3dfy/src/index";
import { block, canvasOf, during, settle } from "./support";

afterEach(async () => {
  await cleanup();
  document.body.replaceChildren();
  getSelection()?.removeAllRanges();
});

const heading = (text: string, style = "") => {
  const h1 = document.createElement("h1");
  h1.style.cssText = `margin: 0; font: 800 72px/1 sans-serif; color: #f0763a; ${style}`;
  h1.innerHTML = text;
  return h1;
};

/** The offsets of an element's shadows, px, the hard ones (no blur) and the soft ones. */
const shadowsOf = (element: Element) => {
  const all = [
    ...getComputedStyle(element).textShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g),
  ].map((match) => ({ x: Number(match[1]), y: Number(match[2]), blur: Number(match[3]) }));
  return { hard: all.filter((one) => one.blur === 0), soft: all.filter((one) => one.blur > 0) };
};

const mount = async (content: Node | string, attrs: Record<string, string> = {}) => {
  const view = await mountComponent(threeDfy, {
    attrs: { motion: "none", ...attrs },
    slots: { default: content },
  });
  view.element.style.margin = "60px";
  await settle();
  return view;
};

describe("a heading alone", () => {
  it("gets no slab: nothing is drawn behind the letters, and no light over them", async () => {
    const view = await mount(heading("Solid"), { view: "bottom-left" });
    expect(view.query(".object").dataset.letters).toBe("plain");
    expect(canvasOf(view.shadowRoot).width).toBe(0);
    expect(view.query(".frame").getBoundingClientRect().width).toBe(0);
    expect(getComputedStyle(view.query(".lights")).display).toBe("none");
    expect(view.queryAll(".relief")).toHaveLength(0);
    // It is ready all the same, as drawn.
    expect(view.events.filter((event) => event.name === "ready")).toEqual([
      { name: "ready", detail: { drawn: "body" } },
    ]);
  });

  it.each([
    ["bottom", 0, 1],
    ["top", 0, -1],
    ["left", -1, 0],
    ["right", 1, 0],
    ["bottom-left", -1, 1],
    ["top-right", 1, -1],
  ])("is extruded toward the %s side", async (view3d, x, y) => {
    const h1 = heading("Solid");
    await mount(h1, { view: view3d });
    const far = shadowsOf(h1).hard.at(-1);
    if (far === undefined) throw new Error("no extrusion");
    expect(Math.sign(far.x)).toBe(x);
    expect(Math.sign(far.y)).toBe(y);
    // A solid, not an outline: steps of a px at most.
    expect(shadowsOf(h1).hard.length).toBeGreaterThanOrEqual(
      Math.max(Math.abs(far.x), Math.abs(far.y)),
    );
  });

  it("shows no side from the front, only its shadow on the floor", async () => {
    const h1 = heading("Solid");
    const view = await mount(h1, { view: "front" });
    expect(shadowsOf(h1).hard).toHaveLength(0);
    expect(shadowsOf(h1).soft.length).toBeGreaterThan(0);
    await view.setAttribute("shadow", "0");
    await settle();
    expect(getComputedStyle(h1).textShadow).toBe("none");
  });

  it("is as deep as its font size asks, within what reads as solid, or exactly as thickness says", async () => {
    const h1 = heading("Solid");
    const view = await mount(h1, { view: "bottom" });
    const auto = shadowsOf(h1).hard.at(-1)?.y ?? 0;
    expect(auto).toBeGreaterThan(2);
    expect(auto).toBeLessThanOrEqual(16);
    await view.setAttribute("thickness", "4");
    await settle();
    expect(shadowsOf(h1).hard.at(-1)?.y ?? 0).toBeLessThan(auto);
    // Asked for, a depth far past what the object would choose is honored.
    await view.setAttribute("thickness", "120");
    await settle();
    const deep = shadowsOf(h1).hard;
    const pitch = Number(/rotateX\(([\d.]+)deg\)/.exec(view.query(".object").style.transform)?.[1]);
    expect(deep.at(-1)?.y ?? 0).toBeCloseTo(120 * Math.tan((pitch * Math.PI) / 180), 0);
    expect(deep.at(-1)?.y ?? 0).toBeGreaterThan(40);
    expect(deep.length).toBeLessThanOrEqual(96);
  });

  it("stays flat with relief 0", async () => {
    const h1 = heading("Solid");
    const view = await mount(h1, { view: "bottom-left", relief: "0", shadow: "0" });
    expect(getComputedStyle(h1).textShadow).toBe("none");
    expect(canvasOf(view.shadowRoot).width).toBe(0);
  });

  it("stays the page's own text: selectable, in its own font and color, never changed", async () => {
    const h1 = heading("Still text");
    const before = h1.outerHTML;
    await mount(h1, { view: "bottom-left" });
    expect(h1.outerHTML).toBe(before);
    expect(h1.getRootNode()).toBe(document);
    expect(getComputedStyle(h1).color).toBe("rgb(240, 118, 58)");
    expect(getComputedStyle(h1).fontSize).toBe("72px");
    getSelection()?.selectAllChildren(h1);
    expect(getSelection()?.toString()).toBe("Still text");
    await userEvent.tripleClick(h1);
    expect(getSelection()?.toString().trim()).toBe("Still text");
  });

  it("follows the pointer with tilt: the extrusion turns with the pose", async () => {
    const h1 = heading("Tilt me");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "tilt" },
      slots: { default: h1 },
    });
    view.element.style.cssText = "display: inline-block; margin: 60px";
    await settle();
    expect(shadowsOf(h1).hard).toHaveLength(0);
    const box = h1.getBoundingClientRect();
    await userEvent.hover(h1, { position: { x: box.width - 6, y: 8 } });
    await during(600);
    const far = shadowsOf(h1).hard.at(-1);
    if (far === undefined) throw new Error("no extrusion");
    // The pointer is at the top right: that corner sinks, and the left and bottom sides show.
    expect(far.x).toBeLessThan(0);
    expect(far.y).toBeGreaterThan(0);
  });
});

describe("what counts as text alone", () => {
  it("is text put straight in the tag, with no element around it", async () => {
    const view = await mount("How are you?", { view: "bottom-left", motion: "tilt" });
    view.element.style.cssText = "margin: 40px 0; font: 800 30px/1.1 sans-serif; color: #0f9d76";
    await during(250);
    const object = view.query(".object");
    expect(object.dataset.letters).toBe("plain");
    expect(canvasOf(view.shadowRoot).width).toBe(0);
    // The page's font and color, inherited, and the letters extruded in that color.
    const shadow = getComputedStyle(view.element).textShadow;
    expect(getComputedStyle(object).textShadow).not.toBe("none");
    expect(shadow).toBe("none");
    // The tag runs the whole line; the object is only the text, and turns about its middle.
    const host = view.element.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(view.element);
    const [pivotX = "", pivotY = ""] = object.style.transformOrigin.split(" ");
    object.style.transform = "none";
    const ink = range.getBoundingClientRect();
    expect(host.width).toBeGreaterThan(ink.width * 1.5);
    expect(
      Math.abs(Number.parseFloat(pivotX) - (ink.left - host.left + ink.width / 2)),
    ).toBeLessThan(2);
    expect(
      Math.abs(Number.parseFloat(pivotY) - (ink.top - host.top + ink.height / 2)),
    ).toBeLessThan(2);
    await during(100);
    // The empty part of the line moves nothing; the text does.
    const rest = object.style.transform;
    view.element.dispatchEvent(
      new PointerEvent("pointermove", { clientX: host.right - 20, clientY: host.top + 20 }),
    );
    await during(300);
    expect(object.style.transform).toBe(rest);
    view.element.dispatchEvent(
      new PointerEvent("pointermove", { clientX: ink.right - 4, clientY: ink.top + 4 }),
    );
    await during(400);
    expect(object.style.transform).not.toBe(rest);
  });

  it("is a heading with words in other elements, each shaded in its own color", async () => {
    const h1 = heading(
      `Mixed <strong style="color: #2563eb">strong</strong> and <a href="#x">a link</a>`,
    );
    const view = await mount(h1, { view: "bottom" });
    expect(view.query(".object").dataset.letters).toBe("plain");
    const strong = h1.querySelector("strong") as Element;
    const own = getComputedStyle(strong).textShadow;
    expect(own).not.toBe("none");
    expect(own).not.toBe(getComputedStyle(h1).textShadow);
    expect(shadowsOf(h1.querySelector("a") as Element).hard.length).toBeGreaterThan(0);
  });

  it("is not white space around an element: a card stays a card", async () => {
    const card = block("width: 200px; height: 100px; background: #1f2937; color: #fff", "Card");
    const view = await mount(card, { view: "bottom" });
    view.element.prepend(document.createTextNode("\n    "));
    view.element.append(document.createTextNode("\n  "));
    await during(250);
    expect(view.query(".object").dataset.letters).toBeUndefined();
    expect(canvasOf(view.shadowRoot).width).toBeGreaterThan(0);
  });

  it("is not text with anything painted in it", async () => {
    const h1 = heading(`New <span style="background: #111827; padding: 0 12px">badge</span>`);
    const view = await mount(h1, { view: "bottom" });
    expect(view.query(".object").dataset.letters).toBeUndefined();
    expect(canvasOf(view.shadowRoot).width).toBeGreaterThan(0);
  });
});

describe("text that does not get solid letters", () => {
  it("is long or small text: it takes the pose, with no slab and no stack", async () => {
    const p = document.createElement("p");
    p.style.cssText = "margin: 0; max-width: 420px; font: 16px/1.5 sans-serif";
    p.textContent = "A paragraph is too small and too long for solid letters. ".repeat(3);
    const view = await mount(p, { view: "bottom-left" });
    expect(view.query(".object").dataset.letters).toBe("plain");
    expect(view.query(".object").style.transform).toContain("rotate");
    expect(getComputedStyle(p).textShadow).toBe("none");
    expect(canvasOf(view.shadowRoot).width).toBe(0);
  });

  it("keeps a text-shadow of its own", async () => {
    const h1 = heading("Mine", "text-shadow: rgb(255, 0, 0) 3px 3px 0px");
    await mount(h1, { view: "bottom-left" });
    expect(getComputedStyle(h1).textShadow).toBe("rgb(255, 0, 0) 3px 3px 0px");
  });
});

describe("letters filled by a clipped background", () => {
  it("take the stack as a filter behind them, in the gradient's color", async () => {
    const h1 = heading(
      "Gradient",
      "background: linear-gradient(90deg, #6d28d9, #f59e0b); -webkit-background-clip: text; background-clip: text; color: transparent",
    );
    const view = await mount(h1, { view: "bottom-right" });
    const object = view.query(".object");
    expect(object.dataset.letters).toBe("clipped");
    expect(getComputedStyle(h1).textShadow).toBe("none");
    // The stack sits inside the turned box, which keeps no filter of its own.
    expect(getComputedStyle(object).filter).toBe("none");
    const filter = getComputedStyle(view.query("slot")).filter;
    expect(filter).toContain("drop-shadow(");
    expect(filter).not.toContain("rgba(0, 0, 0, 0)");
    expect(canvasOf(view.shadowRoot).width).toBe(0);
  });
});
