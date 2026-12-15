/**
 * The DOM face and the WebGL body, drawn by two renderers, line up to the pixel; the body follows
 * the content's shape and colors; nothing drawn makes the page larger; and the content inside
 * keeps working. Only a browser lays out, transforms in 3D and draws WebGL, so this runs in
 * Chromium.
 */
import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import threeDfy from "../components/3dfy/src/index";
import { taWorkshop } from "../shared/dom/workshop";
import { block, canvasOf, during, paintedBox, pixelAt, settle, steady } from "./support";

afterEach(async () => {
  await cleanup();
  document.body.replaceChildren();
  document.body.style.cssText = "";
});

describe("the face and the body", () => {
  it.each(["front", "bottom", "top", "left", "top-left", "bottom-right"])(
    "line up to the pixel in the %s view",
    async (view) => {
      const view3d = await mountComponent(threeDfy, {
        attrs: { view, motion: "none", thickness: "1", shadow: "0" },
        slots: { default: block("width: 240px; height: 150px; background: #3366ff") },
      });
      view3d.element.style.margin = "90px";
      await settle();
      expect(taWorkshop().renderer).not.toBeNull();
      const content = view3d.element.firstElementChild;
      if (content === null) throw new Error("no content");
      const face = content.getBoundingClientRect();
      const body = paintedBox(canvasOf(view3d.shadowRoot));
      // The body is one px deep: its box is the face's, give or take that px.
      expect(Math.abs(body.left - face.left)).toBeLessThan(2);
      expect(Math.abs(body.top - face.top)).toBeLessThan(2);
      expect(Math.abs(body.right - face.right)).toBeLessThan(2);
      expect(Math.abs(body.bottom - face.bottom)).toBeLessThan(2);
    },
  );

  it("stay lined up for a face that is not in the middle of its tag", async () => {
    const button = document.createElement("button");
    button.style.cssText =
      "width: 140px; height: 48px; margin: 12px 0 30px 70px; border: 0; background: #e11d48";
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom-left", motion: "none", thickness: "1", shadow: "0" },
      slots: { default: button },
    });
    view.element.style.margin = "80px";
    await settle();
    const face = button.getBoundingClientRect();
    const body = paintedBox(canvasOf(view.shadowRoot));
    expect(Math.abs(body.left - face.left)).toBeLessThan(2);
    expect(Math.abs(body.top - face.top)).toBeLessThan(2);
    expect(Math.abs(body.right - face.right)).toBeLessThan(2);
    expect(Math.abs(body.bottom - face.bottom)).toBeLessThan(2);
  });
});

describe("the body", () => {
  it("follows the content's shape: a pill has no corners", async () => {
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none", thickness: "20", shadow: "0" },
      slots: {
        default: block("width: 220px; height: 60px; border-radius: 999px; background: #f97316"),
      },
    });
    view.element.style.margin = "60px";
    await settle();
    const content = view.element.firstElementChild;
    if (content === null) throw new Error("no content");
    const face = content.getBoundingClientRect();
    const canvas = canvasOf(view.shadowRoot);
    expect(pixelAt(canvas, face.left + 110, face.top + 30).a).toBe(255);
    // Inside the content's box, outside its rounded outline.
    expect(pixelAt(canvas, face.left + 3, face.top + 3).a).toBe(0);
    expect(pixelAt(canvas, face.right - 3, face.bottom - 3).a).toBe(0);
  });

  it("continues the content's own colors around its sides", async () => {
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom", motion: "none", thickness: "60", shadow: "0" },
      slots: {
        default: block(
          "width: 300px; height: 90px; background: linear-gradient(90deg, #ff0000, #0000ff)",
        ),
      },
    });
    view.element.style.margin = "60px";
    await settle();
    const content = view.element.firstElementChild;
    if (content === null) throw new Error("no content");
    const face = content.getBoundingClientRect();
    const canvas = canvasOf(view.shadowRoot);
    // The bottom side shows under the face: red under its left end, blue under its right end.
    const left = pixelAt(canvas, face.left + 40, face.bottom + 8);
    const right = pixelAt(canvas, face.right - 40, face.bottom + 8);
    expect(left.a).toBe(255);
    expect(left.r).toBeGreaterThan(left.b * 2);
    expect(right.b).toBeGreaterThan(right.r * 2);
  });

  it("shows the side its view names, and no other", async () => {
    const view = await mountComponent(threeDfy, {
      attrs: { view: "left", motion: "none", thickness: "60", shadow: "0" },
      slots: { default: block("width: 100px; height: 100px; background: #16a34a") },
    });
    view.element.style.margin = "80px";
    await settle();
    const content = view.element.firstElementChild;
    if (content === null) throw new Error("no content");
    const face = content.getBoundingClientRect();
    const canvas = canvasOf(view.shadowRoot);
    expect(pixelAt(canvas, face.left - 8, face.top + 50).a).toBe(255);
    expect(pixelAt(canvas, face.right + 8, face.top + 50).a).toBe(0);
  });

  it("draws a shadow under it, and none with shadow 0", async () => {
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none", thickness: "30" },
      slots: { default: block("width: 160px; height: 100px; background: #ffffff") },
    });
    view.element.style.margin = "100px";
    await settle();
    const content = view.element.firstElementChild;
    if (content === null) throw new Error("no content");
    const face = content.getBoundingClientRect();
    const under = () => pixelAt(canvasOf(view.shadowRoot), face.left + 80, face.bottom + 6).a;
    expect(under()).toBeGreaterThan(20);
    await view.setAttribute("shadow", "0");
    await settle();
    expect(under()).toBe(0);
  });
});

describe("the page around an object", () => {
  it("never gets wider or longer for what is drawn past the content", async () => {
    document.body.style.cssText = "margin: 0";
    const flat = block("height: 300px; background: #f97316; border-radius: 24px");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom-right", thickness: "90", shadow: "2" },
      slots: { default: flat },
    });
    await settle();
    const root = document.documentElement;
    // The object fills the page's width and ends the page: its body and shadow reach past both.
    expect(view.element.getBoundingClientRect().width).toBe(root.clientWidth);
    expect(root.scrollWidth).toBe(root.clientWidth);
    expect(root.scrollHeight).toBeLessThanOrEqual(Math.max(root.clientHeight, 300));
    // The turned face itself stays inside the page.
    const face = flat.getBoundingClientRect();
    expect(face.right).toBeLessThanOrEqual(root.clientWidth);
    expect(face.left).toBeGreaterThanOrEqual(0);
    expect(canvasOf(view.shadowRoot).width).toBeGreaterThan(0);
  });

  it.each(["bottom", "bottom-right", "front"])(
    "never gets wider for an object standing on another at its edge, in the %s view",
    async (view) => {
      // A phone's width, given back after the test.
      const { innerWidth: width, innerHeight: height } = window;
      onTestFinished(() => page.viewport(width, height));
      await page.viewport(375, 812);
      document.body.style.cssText = "margin: 0; padding: 0 10px";
      const content = block(
        "display: flex; justify-content: flex-end; align-items: center; height: 220px; padding-right: 8px; background: #e5e7eb",
        `<ta-3dfy id="inner" thickness="14" material="gloss"><button style="width: 68px; height: 68px; border: 0; border-radius: 50%; background: #f97316">Play</button></ta-3dfy>`,
      );
      const view3d = await mountComponent(threeDfy, {
        attrs: { view, thickness: "34" },
        slots: { default: content },
      });
      // Measured once both objects have drawn and stopped moving, however long that takes.
      const frame = () =>
        content.querySelector("#inner")?.shadowRoot?.querySelector<HTMLElement>(".frame");
      await during(300);
      expect(
        await steady(() =>
          [view3d.query(".object").style.transform, frame()?.getAttribute("style") ?? ""].join("|"),
        ),
      ).toBe(true);
      const root = document.documentElement;
      expect(root.scrollWidth).toBe(root.clientWidth);
      const drawn = frame()?.getBoundingClientRect();
      expect(drawn?.width).toBeGreaterThan(0);
      expect(drawn?.right).toBeLessThanOrEqual(root.clientWidth + 0.5);
    },
  );

  it("never makes a scrolling box scroll further", async () => {
    const scroller = block("width: 320px; height: 200px; overflow: auto; margin: 40px");
    document.body.append(scroller);
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom-right", thickness: "80", shadow: "2" },
      slots: { default: block("height: 200px; background: #7c3aed") },
    });
    scroller.append(view.element);
    await settle();
    expect(scroller.contains(view.element)).toBe(true);
    expect(scroller.scrollWidth).toBe(scroller.clientWidth);
    expect(scroller.scrollHeight).toBe(scroller.clientHeight);
  });

  it("keeps the size the content would have without it", async () => {
    const bare = block("height: 80px; background: #0ea5e9");
    document.body.append(bare);
    const wrapped = block("height: 80px; background: #0ea5e9");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front" },
      slots: { default: wrapped },
    });
    await settle();
    expect(view.element.getBoundingClientRect().width).toBe(bare.getBoundingClientRect().width);
    expect(view.element.getBoundingClientRect().height).toBe(80);
    expect(wrapped.getBoundingClientRect().width).toBe(bare.getBoundingClientRect().width);
  });
});

describe("the content", () => {
  it("stays live: a turned button still takes a click and the keyboard", async () => {
    const pressed = vi.fn();
    const button = document.createElement("button");
    button.textContent = "Add to cart";
    button.style.cssText = "padding: 14px 22px; border: 0; background: #2563eb; color: #fff";
    button.addEventListener("click", pressed);
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom-left", thickness: "30" },
      slots: { default: button },
    });
    view.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    await userEvent.click(button);
    expect(pressed).toHaveBeenCalledTimes(1);
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(pressed).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(button);
  });

  it("is never changed: no attribute or style is written to it", async () => {
    const card = block(
      "width: 260px; padding: 20px; background: #1f2937; color: #fff; border-radius: 16px",
      `<span class="badge" style="background: #f97316; padding: 2px 8px; border-radius: 99px">New</span><p>Text</p>`,
    );
    const before = card.outerHTML;
    await mountComponent(threeDfy, { slots: { default: card } });
    await settle();
    expect(card.outerHTML).toBe(before);
  });
});

describe("the depth of what is inside", () => {
  const cardWith = (inner: string) =>
    block(
      "width: 300px; padding: 24px; background: #111827; color: #fff; border-radius: 18px",
      inner,
    );
  const reliefsOf = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>(".relief")];

  it("raises a badge and a button, sinks a field and domes a dot, each over its own box", async () => {
    const card = cardWith(
      `<span id="badge" style="display: inline-block; background: #f97316; padding: 3px 10px; border-radius: 99px">New</span>
       <i id="dot" style="display: block; width: 24px; height: 24px; margin: 10px 0; border-radius: 50%; background: #22c55e"></i>
       <input id="field" style="display: block; width: 200px; margin: 10px 0; padding: 8px; border: 1px solid #374151; background: #030712; color: #fff; appearance: none" />
       <button id="go" type="button" style="padding: 8px 16px; border: 0; border-radius: 8px; background: #2563eb; color: #fff">Go</button>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none" },
      slots: { default: card },
    });
    view.element.style.margin = "40px";
    await settle();
    const reliefs = reliefsOf(view.shadowRoot);
    expect(reliefs.map((relief) => relief.dataset.kind)).toEqual([
      "raised",
      "dome",
      "sunken",
      "raised",
    ]);
    for (const [index, id] of ["badge", "dot", "field", "go"].entries()) {
      const wanted = card.querySelector(`#${id}`)?.getBoundingClientRect();
      const got = reliefs[index]?.getBoundingClientRect();
      if (wanted === undefined || got === undefined) throw new Error(`no box for ${id}`);
      expect(Math.abs(got.left - wanted.left)).toBeLessThan(1);
      expect(Math.abs(got.top - wanted.top)).toBeLessThan(1);
      expect(Math.abs(got.width - wanted.width)).toBeLessThan(1);
      expect(Math.abs(got.height - wanted.height)).toBeLessThan(1);
    }
    // The badge's light follows its own corners.
    expect(getComputedStyle(reliefs[0] as HTMLElement).borderTopLeftRadius).not.toBe("0px");
  });

  it("stays over each box when the object is turned", async () => {
    const card = cardWith(
      `<button id="go" type="button" style="padding: 8px 16px; border: 0; border-radius: 8px; background: #2563eb; color: #fff">Go</button>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom-left", motion: "none" },
      slots: { default: card },
    });
    view.element.style.margin = "60px";
    await settle();
    const wanted = card.querySelector("#go")?.getBoundingClientRect();
    const got = reliefsOf(view.shadowRoot)[0]?.getBoundingClientRect();
    if (wanted === undefined || got === undefined) throw new Error("no box");
    expect(Math.abs(got.left - wanted.left)).toBeLessThan(1);
    expect(Math.abs(got.top - wanted.top)).toBeLessThan(1);
    expect(Math.abs(got.right - wanted.right)).toBeLessThan(1);
    expect(Math.abs(got.bottom - wanted.bottom)).toBeLessThan(1);
  });

  it("follows the content when it changes", async () => {
    const card = cardWith(`<p>Nothing raised yet.</p>`);
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none" },
      slots: { default: card },
    });
    await settle();
    expect(reliefsOf(view.shadowRoot)).toHaveLength(0);
    card.insertAdjacentHTML(
      "beforeend",
      `<span style="display: inline-block; background: #f97316; padding: 4px 12px">Sale</span>`,
    );
    await during(250);
    expect(reliefsOf(view.shadowRoot)).toHaveLength(1);
  });

  it("is set or switched off for one element by an attribute, and for all by relief", async () => {
    const card = cardWith(
      `<span data-ta-relief="flat" style="display: inline-block; background: #f97316; padding: 4px 12px">Flat</span>
       <span data-ta-relief="sunken" style="display: inline-block; padding: 4px 12px">Well</span>
       <span style="display: inline-block; background: #22c55e; padding: 4px 12px">Raised</span>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none" },
      slots: { default: card },
    });
    await settle();
    expect(reliefsOf(view.shadowRoot).map((relief) => relief.dataset.kind)).toEqual([
      "sunken",
      "raised",
    ]);
    await view.setAttribute("relief", "0");
    await during(250);
    expect(reliefsOf(view.shadowRoot)).toHaveLength(0);
  });

  it("reads through a component's own shadow root", async () => {
    class Wrapped extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: "open" }).innerHTML =
          `<button style="display: block; width: 180px; height: 52px; border: 0; border-radius: 26px; background: #db2777"><slot></slot></button>`;
      }
    }
    if (customElements.get("ta-test-wrapped") === undefined) {
      customElements.define("ta-test-wrapped", Wrapped);
    }
    const wrapped = document.createElement("ta-test-wrapped");
    wrapped.textContent = "Inside";
    wrapped.style.display = "block";
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none", thickness: "20", shadow: "0" },
      slots: { default: wrapped },
    });
    view.element.style.margin = "60px";
    await settle();
    const inner = wrapped.shadowRoot?.querySelector("button")?.getBoundingClientRect();
    if (inner === undefined) throw new Error("no inner button");
    const canvas = canvasOf(view.shadowRoot);
    // The body is the inner button's pill, not the host's full-width box.
    expect(pixelAt(canvas, inner.left + 90, inner.top + 26).a).toBe(255);
    expect(pixelAt(canvas, inner.left + 2, inner.top + 2).a).toBe(0);
    expect(pixelAt(canvas, inner.right + 30, inner.top + 26).a).toBe(0);
  });
});

describe("motion", () => {
  const transformOf = (root: ShadowRoot) =>
    root.querySelector<HTMLElement>(".object")?.style.transform ?? "";

  it("tilts toward the pointer and comes back to its view", async () => {
    const content = block("width: 240px; height: 160px; background: #0f766e");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    expect(transformOf(view.shadowRoot)).toBe("none");
    await userEvent.hover(content, { position: { x: 220, y: 20 } });
    await during(600);
    const tilted = transformOf(view.shadowRoot);
    expect(tilted).toContain("rotateX(");
    expect(tilted).toContain("rotateY(");
    await userEvent.unhover(content);
    await during(900);
    expect(transformOf(view.shadowRoot)).toBe("none");
  });

  it("does not move at all with motion none", async () => {
    const content = block("width: 240px; height: 160px; background: #0f766e");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    await userEvent.hover(content, { position: { x: 220, y: 20 } });
    await during(300);
    expect(transformOf(view.shadowRoot)).toBe("none");
  });

  it("leans as it passes through the screen with scroll", async () => {
    document.body.style.cssText = "margin: 0; height: 4000px";
    const content = block("width: 240px; height: 160px; background: #0f766e");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "scroll" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 20px 80px";
    await during(300);
    const high = transformOf(view.shadowRoot);
    window.scrollTo(0, 0);
    view.element.style.marginTop = `${String(innerHeight - 100)}px`;
    await during(500);
    const low = transformOf(view.shadowRoot);
    expect(high).toContain("rotateX(");
    expect(low).toContain("rotateX(-");
    expect(high).not.toContain("rotateX(-");
  });
});

describe("leaving the page", () => {
  it("leaves the workshop and empties its canvas", async () => {
    const view = await mountComponent(threeDfy, {
      slots: { default: block("width: 200px; height: 100px; background: #be123c") },
    });
    await settle();
    const canvas = canvasOf(view.shadowRoot);
    expect(canvas.width).toBeGreaterThan(0);
    const before = taWorkshop().objects.size;
    await view.unmount();
    expect(taWorkshop().objects.size).toBe(before - 1);
    expect(canvas.width).toBe(0);
  });
});

describe("becoming ready", () => {
  const readyOf = (view: { events: readonly { name: string; detail: unknown }[] }) =>
    view.events.filter((event) => event.name === "ready").map((event) => event.detail);

  it("holds the content unseen, in its place, until the first drawing, then says so once", async () => {
    const content = block("width: 200px; height: 100px; background: #be123c");
    const view = await mountComponent(threeDfy, { slots: { default: content } });
    const scene = view.query(".scene");
    // Not drawn yet: unseen, but laid out, and still there for assistive technology.
    expect(scene.hasAttribute("data-wait")).toBe(true);
    expect(getComputedStyle(scene).opacity).toBe("0");
    expect(getComputedStyle(scene).visibility).toBe("visible");
    expect(view.element.getBoundingClientRect().height).toBe(100);
    expect(readyOf(view)).toEqual([]);
    await settle();
    expect(readyOf(view)).toEqual([{ drawn: "body" }]);
    expect(scene.hasAttribute("data-wait")).toBe(false);
    expect(canvasOf(view.shadowRoot).width).toBeGreaterThan(0);
    await during(300);
    expect(getComputedStyle(scene).opacity).toBe("1");
    // Later drawings say nothing more.
    await view.setAttribute("view", "left");
    await settle();
    expect(readyOf(view)).toHaveLength(1);
  });

  it("gives up waiting after 600 ms: the content shows and the page is told", async () => {
    // Nothing to draw: the content has no size yet.
    const content = block("width: 0; height: 0");
    const view = await mountComponent(threeDfy, { slots: { default: content } });
    const scene = view.query(".scene");
    await during(300);
    expect(readyOf(view)).toEqual([]);
    expect(scene.hasAttribute("data-wait")).toBe(true);
    await during(450);
    expect(readyOf(view)).toEqual([{ drawn: "none" }]);
    expect(scene.hasAttribute("data-wait")).toBe(false);
    expect(getComputedStyle(scene).opacity).toBe("1");
  });

  it("shows by itself after 600 ms, whatever the script does", async () => {
    const view = await mountComponent(threeDfy, {
      slots: { default: block("width: 0; height: 0") },
    });
    const scene = view.query(".scene");
    // As if nothing ever took the hold off: the styles alone end it.
    await during(800);
    scene.setAttribute("data-wait", "");
    expect(getComputedStyle(scene).opacity).toBe("0");
    await during(750);
    expect(scene.hasAttribute("data-wait")).toBe(true);
    expect(getComputedStyle(scene).opacity).toBe("1");
  });

  it("does not wait for an object away from the screen", async () => {
    document.body.style.cssText = "margin: 0";
    document.body.append(block("height: 3000px"));
    const view = await mountComponent(threeDfy, {
      slots: { default: block("width: 200px; height: 100px; background: #be123c") },
    });
    await during(200);
    expect(readyOf(view)).toEqual([{ drawn: "none" }]);
    expect(canvasOf(view.shadowRoot).width).toBe(0);
  });

  it("shows at once when the keyboard reaches the content", async () => {
    const button = document.createElement("button");
    button.textContent = "Go";
    const view = await mountComponent(threeDfy, { slots: { default: button } });
    const scene = view.query(".scene");
    scene.setAttribute("data-wait", "");
    button.focus();
    expect(getComputedStyle(scene).opacity).toBe("1");
  });
});

describe("a view of the page's own", () => {
  const transformOf = (root: ShadowRoot) =>
    root.querySelector<HTMLElement>(".object")?.style.transform ?? "";

  it("turns the object by exactly the angles given", async () => {
    const view = await mountComponent(threeDfy, {
      attrs: { view: "14 -6", motion: "none", thickness: "40", shadow: "0" },
      slots: { default: block("width: 160px; height: 160px; background: #16a34a") },
    });
    view.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    // Sideways 14 shows the right side (a yaw of -14); up -6 shows the bottom (a pitch of 6).
    expect(transformOf(view.shadowRoot)).toBe("rotateX(6deg) rotateY(-14deg)");
    const content = view.element.firstElementChild;
    if (content === null) throw new Error("no content");
    const face = content.getBoundingClientRect();
    const canvas = canvasOf(view.shadowRoot);
    expect(pixelAt(canvas, face.right + 4, face.top + 80).a).toBe(255);
    expect(pixelAt(canvas, face.left - 4, face.top + 80).a).toBe(0);
    await view.setAttribute("view", "[-20, 0]");
    // It eases from one view to the other.
    await during(1200);
    expect(transformOf(view.shadowRoot)).toBe("rotateY(20deg)");
  });

  it("falls back to the default view for anything it cannot read", async () => {
    const content = block("width: 120px; height: 60px; background: #16a34a");
    const named = await mountComponent(threeDfy, {
      attrs: { view: "bottom", motion: "none" },
      slots: { default: content.cloneNode() },
    });
    const wrong = await mountComponent(threeDfy, {
      attrs: { view: "sideways 3", motion: "none" },
      slots: { default: content },
    });
    await settle();
    expect(transformOf(wrong.shadowRoot)).toBe(transformOf(named.shadowRoot));
    expect(transformOf(wrong.shadowRoot)).toContain("rotateX(");
  });
});

describe("a thickness the page asks for", () => {
  it("is honored up to 200 px: the body is as deep as asked, far past what it would choose", async () => {
    const content = block("width: 120px; height: 120px; border-radius: 20px; background: #16a34a");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "30 0", motion: "none", thickness: "200", shadow: "0" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 60px 160px";
    await settle();
    const face = content.getBoundingClientRect();
    const canvas = canvasOf(view.shadowRoot);
    // A wall 200 px deep, turned 30 degrees, shows about 85 px of itself.
    expect(pixelAt(canvas, face.right + 70, face.top + 60).a).toBe(255);
    expect(pixelAt(canvas, face.right + 110, face.top + 60).a).toBe(0);
    // Left to itself the same object is a fraction as deep.
    await view.setAttribute("thickness", "0");
    await during(300);
    expect(pixelAt(canvas, face.right + 40, face.top + 60).a).toBe(0);
  });

  it("is honored for an object standing on another", async () => {
    const content = block(
      "display: grid; place-items: center; width: 300px; height: 240px; background: #1f2937",
      `<ta-3dfy id="inner" thickness="120" shadow="0"><div style="width: 60px; height: 60px; background: #9ca3af"></div></ta-3dfy>`,
    );
    await mountComponent(threeDfy, {
      attrs: { view: "30 0", motion: "none" },
      slots: { default: content },
    });
    await during(400);
    const object = content
      .querySelector("#inner")
      ?.shadowRoot?.querySelector<HTMLElement>(".object");
    const moved = /^translate\((-?[\d.]+)px/.exec(object?.style.transform ?? "");
    // Its face stands 120 px off its base: tan(30 degrees) of that across the face under it.
    expect(Number(moved?.[1])).toBeCloseTo(-120 * Math.tan(Math.PI / 6), 0);
  });
});

describe("a wrapper that paints nothing", () => {
  /** A knob among small ticks and a label, in a box with no background: a dial with no panel. */
  const dial = () =>
    block(
      "position: relative; width: 260px; height: 260px",
      `<i style="position: absolute; left: 10px; top: 10px; width: 4px; height: 14px; background: #f97316"></i>
       <i style="position: absolute; right: 10px; top: 10px; width: 4px; height: 14px; background: #f97316"></i>
       <div id="knob" style="position: absolute; left: 50px; top: 40px; width: 160px; height: 160px; border-radius: 50%; background: #2b2826"></div>
       <div style="position: absolute; inset: auto 0 6px; text-align: center">Temperature</div>`,
    );

  it("gives its body to the one box that leads it, not a slab to the whole", async () => {
    const content = dial();
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none", thickness: "20", shadow: "0" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 60px";
    await settle();
    const knob = content.querySelector("#knob")?.getBoundingClientRect();
    const whole = content.getBoundingClientRect();
    if (knob === undefined) throw new Error("no knob");
    const canvas = canvasOf(view.shadowRoot);
    // The body is the knob, round as the knob is; the rest of the wrapper has nothing behind it.
    expect(pixelAt(canvas, knob.left + 80, knob.top + 80).a).toBe(255);
    expect(pixelAt(canvas, knob.left + 4, knob.top + 4).a).toBe(0);
    expect(pixelAt(canvas, whole.left + 20, whole.top + 60).a).toBe(0);
    expect(pixelAt(canvas, whole.left + 130, whole.bottom - 16).a).toBe(0);
    // The pose turns about the knob's middle.
    const [x = "", y = ""] = view.query(".object").style.transformOrigin.split(" ");
    expect(Number.parseFloat(x)).toBeCloseTo(130, 0);
    expect(Number.parseFloat(y)).toBeCloseTo(120, 0);
  });

  it("keeps its slab when no box leads: several of a size, or only small ones", async () => {
    const content = block(
      "display: flex; gap: 20px; width: 260px; height: 100px",
      `<div style="flex: 1; background: #2563eb"></div><div style="flex: 1; background: #f97316"></div>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none", thickness: "20", shadow: "0" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 60px";
    await settle();
    const whole = content.getBoundingClientRect();
    // Between the two boxes: the slab.
    expect(pixelAt(canvasOf(view.shadowRoot), whole.left + 130, whole.top + 50).a).toBe(255);
  });

  it("leaves a box turned by a box around it flat", async () => {
    const content = block(
      "width: 200px; height: 200px; background: #1f2937",
      `<div style="width: 100px; height: 100px; transform: rotate(30deg)"><div style="width: 40px; height: 40px; background: #f97316"></div></div>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none" },
      slots: { default: content },
    });
    await settle();
    expect(view.queryAll(".relief")).toHaveLength(0);
  });
});

describe("dragging inside a tilting object", () => {
  it("holds the tilt while a pointer is pressed, and follows again once it is let go", async () => {
    const content = block("width: 240px; height: 160px; background: #0f766e");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    const object = view.query(".object");
    const box = content.getBoundingClientRect();
    const at = (type: string, x: number, y: number, buttons: number) =>
      view.element.dispatchEvent(
        new PointerEvent(type, { clientX: box.left + x, clientY: box.top + y, buttons }),
      );
    at("pointermove", 40, 40, 0);
    at("pointerdown", 40, 40, 1);
    // The press eases it back toward the floor: the pose is read once it has settled.
    const pose = () => object.style.transform;
    expect(await steady(pose)).toBe(true);
    const held = pose();
    expect(held).toContain("rotate");
    // Pressed, it is pushed back, away from the viewer.
    const back = /translate3d\(0px, 0px, (-[\d.]+)px\)/.exec(held);
    expect(Number(back?.[1])).toBeLessThan(-4);
    // The drag goes across the object, and even leaves it: the pose stays where it was.
    at("pointermove", 200, 140, 1);
    await during(300);
    expect(object.style.transform).toBe(held);
    view.element.dispatchEvent(new PointerEvent("pointerleave", { buttons: 1 }));
    await during(300);
    expect(object.style.transform).toBe(held);
    at("pointerup", 200, 140, 0);
    at("pointermove", 200, 140, 0);
    await during(150);
    expect(await steady(pose)).toBe(true);
    expect(object.style.transform).not.toBe(held);
    expect(object.style.transform).not.toContain("translate3d");
  });
});

describe("an object inside an object", () => {
  /** A dark tile with a lighter cap in the middle of it, the cap an object of its own. */
  const nest = (capAttrs = `thickness="20" shadow="0"`) =>
    block(
      "display: grid; place-items: center; width: 240px; height: 240px; background: #1f2937",
      `<ta-3dfy id="inner" ${capAttrs}><div id="cap" style="width: 100px; height: 100px; background: #9ca3af"></div></ta-3dfy>`,
    );
  const innerOf = (content: HTMLElement) => {
    const inner = content.querySelector<HTMLElement>("#inner");
    const root = inner?.shadowRoot;
    if (inner === null || inner === undefined || root === null || root === undefined) {
      throw new Error("no inner object");
    }
    return { inner, root, object: root.querySelector<HTMLElement>(".object") as HTMLElement };
  };

  it.each([
    ["goes down into the face while pressed, like a key", "tilt", true],
    ["stays up while pressed with motion none, like a knob that is dragged", "none", false],
  ])("%s", async (_, motion, sinks) => {
    const content = nest(`thickness="20" shadow="0" motion="${motion}"`);
    const view = await mountComponent(threeDfy, {
      attrs: { view: "20 0", motion: "none", thickness: "10" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 60px";
    await during(400);
    const { object } = innerOf(content);
    const offset = () =>
      Math.abs(Number(/^translate\((-?[\d.]+)px/.exec(object.style.transform)?.[1] ?? 0));
    const up = offset();
    expect(up).toBeGreaterThan(4);
    const cap = content.querySelector<HTMLElement>("#cap");
    if (cap === null) throw new Error("no cap");
    const box = cap.getBoundingClientRect();
    const at = { clientX: box.left + 50, clientY: box.top + 50, bubbles: true, composed: true };
    cap.dispatchEvent(new PointerEvent("pointerdown", { ...at, buttons: 1 }));
    await during(150);
    if (sinks) expect(offset()).toBeCloseTo(up * 0.4, 0);
    else expect(offset()).toBeCloseTo(up, 1);
    cap.dispatchEvent(new PointerEvent("pointerup", at));
    await during(150);
    expect(offset()).toBeCloseTo(up, 1);
  });

  it("stands on the outer one's face: moved off its base, never turned a second time", async () => {
    const content = nest();
    const view = await mountComponent(threeDfy, {
      attrs: { view: "20 0", motion: "none", thickness: "10" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 60px";
    await during(400);
    const { root, object } = innerOf(content);
    // The outer one is turned; the inner one is only moved, toward the side that is hidden.
    expect(view.query(".object").style.transform).toBe("rotateY(-20deg)");
    const moved = /^translate\((-?[\d.]+)px, (-?[\d.]+)px\)$/.exec(object.style.transform);
    expect(moved).not.toBeNull();
    expect(Number(moved?.[1])).toBeLessThan(-4);
    expect(Number(moved?.[2])).toBe(0);
    expect(object.style.transform).not.toContain("rotate");
    // Its body is drawn by the page's one renderer, its wall on the side the outer one shows.
    const canvas = canvasOf(root);
    expect(canvas.width).toBeGreaterThan(0);
    const pen = canvas.getContext("2d");
    if (pen === null) throw new Error("no 2D context");
    const data = pen.getImageData(0, 0, canvas.width, canvas.height).data;
    let painted = 0;
    for (let at = 3; at < data.length; at += 4) if ((data[at] ?? 0) === 255) painted++;
    const density = canvas.width / Number.parseFloat(canvas.style.width);
    // More than the cap's own face: the face and the wall beside it.
    expect(painted / density ** 2).toBeGreaterThan(100 * 100 + 300);
  });

  it("follows the outer one when it turns, and has no view or motion of its own", async () => {
    const content = nest(`thickness="20" view="top" motion="float"`);
    const view = await mountComponent(threeDfy, {
      attrs: { view: "20 0", motion: "none" },
      slots: { default: content },
    });
    await during(400);
    const { object } = innerOf(content);
    const before = object.style.transform;
    expect(before).toMatch(/^translate\(-/);
    await view.setAttribute("view", "-20 0");
    // The outer one eases to its new view, and both then come to rest.
    await during(2200);
    expect(object.style.transform).toMatch(/^translate\(\d/);
    expect(object.style.transform).not.toContain("rotate");
    expect(object.hasAttribute("data-moving")).toBe(false);
  });

  it("is ready by itself, and takes no light of the outer one", async () => {
    const content = nest();
    const heard: string[] = [];
    content.addEventListener("ta-3dfy:ready", (event) => {
      heard.push((event as CustomEvent<{ drawn: string }>).detail.drawn);
    });
    const view = await mountComponent(threeDfy, {
      attrs: { view: "20 0", motion: "none" },
      slots: { default: content },
    });
    await during(400);
    expect(heard).toEqual(["body"]);
    // The outer one hears its own and, as it rises through the page, the inner one's.
    expect(view.events.filter((event) => event.name === "ready")).toHaveLength(2);
    // The outer one reads the inner one as something that covers, not as a box to light.
    expect(view.queryAll(".relief")).toHaveLength(0);
  });

  it("makes text stand on the outer one's face as solid letters that lean with it", async () => {
    const content = block(
      "display: grid; place-items: center; width: 300px; height: 160px; background: #1f2937; color: #fff",
      `<ta-3dfy id="inner" thickness="4"><span id="word" style="font: 700 48px sans-serif">22.0</span></ta-3dfy>`,
    );
    await mountComponent(threeDfy, {
      attrs: { view: "20 0", motion: "none" },
      slots: { default: content },
    });
    await during(400);
    const { object } = innerOf(content);
    expect(object.dataset.letters).toBe("plain");
    const shadow = getComputedStyle(content.querySelector("#word") as Element).textShadow;
    const offsets = [...shadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px 0px/g)].map((m) => Number(m[1]));
    expect(offsets.length).toBeGreaterThan(0);
    // The back of the letters shows on the right, as the right side of the outer object does.
    expect(Math.max(...offsets)).toBeGreaterThan(0);
    expect(Math.min(...offsets)).toBeGreaterThanOrEqual(0);
  });
});

describe("the depth an element asks for itself", () => {
  const card = (inner: string) =>
    block("position: relative; width: 300px; height: 200px; background: #111827", inner);
  const liftOf = (relief: HTMLElement) => Number.parseFloat(relief.style.getPropertyValue("--h"));

  it("is the length after its kind, exactly, however deep", async () => {
    const content = card(
      `<i data-ta-relief="raised 60px" style="display: block; width: 60px; height: 30px; background: #f97316"></i>
       <i data-ta-relief="raised 999px" style="display: block; width: 60px; height: 30px; margin-top: 30px; background: #f97316"></i>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom-left", motion: "none" },
      slots: { default: content },
    });
    await settle();
    const [deep, deepest] = view.queryAll(".relief");
    if (deep === undefined || deepest === undefined) throw new Error("no lights");
    expect(liftOf(deep)).toBe(60);
    expect(liftOf(deepest)).toBe(200);
    // Its side is one solid: enough layers that none shows by itself.
    expect(deep.style.getPropertyValue("--stack").split("var(--side)").length - 1).toBeGreaterThan(
      20,
    );
    expect(getComputedStyle(deep).boxShadow.split("rgb").length - 1).toBeGreaterThan(20);
  });

  it("is scaled by the number after its kind, within bounds", async () => {
    const content = card(
      `<i id="one" data-ta-relief="raised" style="display: block; width: 60px; height: 30px; background: #f97316"></i>
       <i id="three" data-ta-relief="raised 3" style="display: block; width: 60px; height: 30px; margin-top: 30px; background: #f97316"></i>
       <i id="much" data-ta-relief="raised 99" style="display: block; width: 60px; height: 30px; margin-top: 30px; background: #f97316"></i>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none" },
      slots: { default: content },
    });
    await settle();
    const [one, three, much] = view.queryAll(".relief");
    if (one === undefined || three === undefined || much === undefined)
      throw new Error("no lights");
    expect(liftOf(three)).toBeCloseTo(liftOf(one) * 3, 1);
    expect(liftOf(much)).toBeCloseTo(liftOf(one) * 4, 1);
    // A raised box shows a side of its own color, darker.
    expect(three.style.getPropertyValue("--side")).toMatch(/^rgb\(/);
  });

  it("is laid over a box turned by its own transform, turned the same way", async () => {
    const content = card(
      `<i id="tick" data-ta-relief="raised 2" style="position: absolute; left: 140px; top: 90px; width: 8px; height: 30px; background: #f97316; transform: rotate(40deg) translateY(-50px)"></i>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none" },
      slots: { default: content },
    });
    view.element.style.margin = "40px";
    await settle();
    const [light] = view.queryAll(".relief");
    const tick = content.querySelector("#tick")?.getBoundingClientRect();
    if (light === undefined || tick === undefined) throw new Error("no light over the tick");
    const got = light.getBoundingClientRect();
    expect(Math.abs(got.left - tick.left)).toBeLessThan(1);
    expect(Math.abs(got.top - tick.top)).toBeLessThan(1);
    expect(Math.abs(got.width - tick.width)).toBeLessThan(1);
    expect(Math.abs(got.height - tick.height)).toBeLessThan(1);
    expect(light.style.transform).toContain("matrix(");
    // Without the attribute a turned box is left flat.
    content.querySelector("#tick")?.removeAttribute("data-ta-relief");
    await during(200);
    expect(view.queryAll(".relief")).toHaveLength(0);
  });

  it("follows a box as it is lit and put out, at once", async () => {
    const content = card(
      `<i id="tick" style="display: block; width: 5px; height: 30px; background: #f97316"></i>`,
    );
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "none" },
      slots: { default: content },
    });
    await settle();
    // Too thin to be given a depth by itself.
    expect(view.queryAll(".relief")).toHaveLength(0);
    const tick = content.querySelector("#tick") as Element;
    for (let round = 0; round < 3; round++) {
      tick.setAttribute("data-ta-relief", "raised 2");
      await during(120);
      expect(view.queryAll(".relief")).toHaveLength(1);
      tick.removeAttribute("data-ta-relief");
      await during(120);
      expect(view.queryAll(".relief")).toHaveLength(0);
    }
  });
});

describe("a press that ends where the object cannot hear it", () => {
  const pressed = async () => {
    const content = block("width: 240px; height: 160px; background: #0f766e");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    const box = content.getBoundingClientRect();
    const at = (type: string, x: number, y: number, buttons: number) =>
      view.element.dispatchEvent(
        new PointerEvent(type, { clientX: box.left + x, clientY: box.top + y, buttons }),
      );
    at("pointermove", 40, 40, 0);
    at("pointerdown", 40, 40, 1);
    // The drag leaves the object with the button still down.
    view.element.dispatchEvent(new PointerEvent("pointerleave", { buttons: 1 }));
    // The press eases it back toward the floor: the pose is read once it has settled.
    const object = view.query(".object");
    expect(await steady(() => object.style.transform)).toBe(true);
    const held = object.style.transform;
    expect(held).toContain("translate3d");
    const held3d = [...taWorkshop().objects].find((one) => one.elements.host === view.element);
    expect(held3d?.pressed).toBe(true);
    /** Whether the tilt follows the pointer again, and the object no longer sinks. */
    const recovered = async () => {
      expect(held3d?.pressed).toBe(false);
      at("pointermove", 200, 140, 0);
      await during(150);
      expect(await steady(() => object.style.transform)).toBe(true);
      expect(object.style.transform).not.toBe(held);
      expect(object.style.transform).toContain("rotate");
      expect(object.style.transform).not.toContain("translate3d");
    };
    return { view, recovered, at };
  };

  it("ends when the button is let go anywhere on the page", async () => {
    const { recovered } = await pressed();
    document.body.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    await recovered();
  });

  it("ends when the browser cancels the pointer", async () => {
    const { recovered } = await pressed();
    document.body.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true }));
    await recovered();
  });

  it("ends when the window loses the focus", async () => {
    const { recovered } = await pressed();
    window.dispatchEvent(new Event("blur"));
    await recovered();
  });

  it("ends when the tab is hidden", async () => {
    const { recovered } = await pressed();
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    try {
      document.dispatchEvent(new Event("visibilitychange"));
    } finally {
      // Back to the browser's own answer.
      Reflect.deleteProperty(document, "visibilityState");
    }
    await recovered();
  });

  it("ends when a pointer capture inside it is lost", async () => {
    const { view, recovered } = await pressed();
    view.element.dispatchEvent(new PointerEvent("lostpointercapture", { bubbles: true }));
    await recovered();
  });

  it("ends by itself the next time the pointer moves over it with no button down", async () => {
    const { recovered } = await pressed();
    // Nothing told it: the move itself says no button is held.
    const one = [...taWorkshop().objects].at(-1);
    expect(one?.pressed).toBe(true);
    const content = one?.elements.host.firstElementChild?.getBoundingClientRect();
    one?.elements.host.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: (content?.left ?? 0) + 200,
        clientY: (content?.top ?? 0) + 140,
        buttons: 0,
      }),
    );
    await recovered();
  });

  it("does not outlive the object: mounted again, it is not pressed", async () => {
    const { view } = await pressed();
    await view.unmount();
    const content = block("width: 240px; height: 160px; background: #0f766e");
    const again = await mountComponent(threeDfy, {
      attrs: { view: "front" },
      slots: { default: content },
    });
    again.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    expect([...taWorkshop().objects].every((one) => !one.pressed)).toBe(true);
    const box = content.getBoundingClientRect();
    again.element.dispatchEvent(
      new PointerEvent("pointermove", { clientX: box.left + 200, clientY: box.top + 140 }),
    );
    await during(600);
    expect(again.query(".object").style.transform).toContain("rotate");
  });

  it("never touches what the visitor may select", async () => {
    const content = block("width: 240px; padding: 20px; background: #fff", "<p>Some words</p>");
    const view = await mountComponent(threeDfy, { slots: { default: content } });
    await settle();
    const text = content.querySelector("p") as Element;
    expect(getComputedStyle(text).userSelect).toBe("auto");
    expect(getComputedStyle(view.query(".object")).userSelect).toBe("auto");
    getSelection()?.selectAllChildren(text);
    expect(getSelection()?.toString()).toBe("Some words");
    getSelection()?.removeAllRanges();
    expect(getSelection()?.toString()).toBe("");
  });
});

describe("the page's light", () => {
  const lightOf = (root: ShadowRoot) => {
    const lights = root.querySelector<HTMLElement>(".lights");
    return {
      x: Number(lights?.style.getPropertyValue("--lx")),
      y: Number(lights?.style.getPropertyValue("--ly")),
    };
  };
  const tile = () => block("width: 160px; height: 100px; background: #9ca3af");
  const mount = async (content: HTMLElement, view = "front") => {
    const mounted = await mountComponent(threeDfy, {
      attrs: { view, motion: "none", thickness: "40", shadow: "0" },
      slots: { default: content },
    });
    return mounted;
  };

  afterEach(() => {
    document.documentElement.style.removeProperty("--ta-light-across");
    document.documentElement.style.removeProperty("--ta-light-up");
  });

  it("comes from above and a little from the left when the page says nothing", async () => {
    const view = await mount(tile());
    await settle();
    expect(lightOf(view.shadowRoot).y).toBeLessThan(0);
    expect(lightOf(view.shadowRoot).x).toBeLessThan(0);
  });

  it("is set for a whole part of the page from any element around the objects", async () => {
    const wrapper = block("--ta-light-across: 0; --ta-light-up: -50");
    document.body.append(wrapper);
    const inside = await mount(tile());
    wrapper.append(inside.element);
    const outside = await mount(tile());
    await during(300);
    // Inside the wrapper the light is from below; outside it is the default one.
    expect(lightOf(inside.shadowRoot).y).toBeGreaterThan(0.9);
    expect(lightOf(outside.shadowRoot).y).toBeLessThan(0);
  });

  it("is overridden on one object, and followed by the objects inside it", async () => {
    document.documentElement.style.setProperty("--ta-light-up", "50");
    const content = block(
      "display: grid; place-items: center; width: 240px; height: 200px; background: #1f2937",
      `<ta-3dfy id="inner"><div style="width: 80px; height: 80px; background: #9ca3af"></div></ta-3dfy>`,
    );
    const view = await mount(content);
    view.element.style.setProperty("--ta-light-up", "-50");
    await during(400);
    expect(lightOf(view.shadowRoot).y).toBeGreaterThan(0);
    const inner = content.querySelector("#inner")?.shadowRoot;
    if (inner === null || inner === undefined) throw new Error("no inner object");
    expect(lightOf(inner).y).toBeGreaterThan(0);
  });

  it("lights the wall that looks at it: from above the top wall is bright, from below dark", async () => {
    const brightness = async (up: string) => {
      document.documentElement.style.setProperty("--ta-light-across", "0");
      document.documentElement.style.setProperty("--ta-light-up", up);
      const content = tile();
      const view = await mount(content, "top");
      view.element.style.cssText = "display: inline-block; margin: 80px";
      await settle();
      const face = content.getBoundingClientRect();
      const wall = pixelAt(canvasOf(view.shadowRoot), face.left + 80, face.top - 8);
      await view.unmount();
      expect(wall.a).toBe(255);
      return wall.r + wall.g + wall.b;
    };
    const above = await brightness("60");
    const below = await brightness("-60");
    expect(above).toBeGreaterThan(below * 1.5);
  });

  it("follows a change of the page's styles without a reload", async () => {
    const view = await mount(tile());
    await settle();
    expect(lightOf(view.shadowRoot).y).toBeLessThan(0);
    document.documentElement.style.setProperty("--ta-light-up", "-60");
    await during(300);
    expect(lightOf(view.shadowRoot).y).toBeGreaterThan(0);
  });

  it("keeps the default for a value that is not a number", async () => {
    const usual = await mount(tile());
    await settle();
    const wanted = lightOf(usual.shadowRoot);
    document.documentElement.style.setProperty("--ta-light-across", "sideways");
    document.documentElement.style.setProperty("--ta-light-up", "bottom");
    const view = await mount(tile());
    await settle();
    expect(lightOf(view.shadowRoot)).toEqual(wanted);
  });

  it("moves the shadow to the side away from it", async () => {
    const dark = async (across: string) => {
      document.documentElement.style.setProperty("--ta-light-across", across);
      document.documentElement.style.setProperty("--ta-light-up", "0");
      const content = block("width: 120px; height: 120px; background: #fff");
      const view = await mountComponent(threeDfy, {
        attrs: { view: "front", motion: "none", thickness: "40" },
        slots: { default: content },
      });
      view.element.style.cssText = "display: inline-block; margin: 100px";
      await settle();
      const face = content.getBoundingClientRect();
      const canvas = canvasOf(view.shadowRoot);
      const sides = {
        left: pixelAt(canvas, face.left - 8, face.top + 60).a,
        right: pixelAt(canvas, face.right + 8, face.top + 60).a,
      };
      await view.unmount();
      return sides;
    };
    const fromLeft = await dark("-70");
    const fromRight = await dark("70");
    expect(fromLeft.right).toBeGreaterThan(fromLeft.left);
    expect(fromRight.left).toBeGreaterThan(fromRight.right);
  });
});

describe("an object the page turns on another's face", () => {
  /** A tile with a small bar on a part that turns, the bar an object of its own. */
  const turning = (transform: string) =>
    block(
      "position: relative; width: 240px; height: 240px; background: #1f2937",
      `<div id="turn" style="position: absolute; inset: 0; transform: ${transform}">
         <ta-3dfy id="inner" thickness="20" shadow="0" style="position: absolute; left: 110px; top: 30px; width: 20px; height: 60px">
           <span id="bar" style="display: block; height: 100%; background: #f97316"></span>
         </ta-3dfy>
       </div>`,
    );
  const innerOf = (content: HTMLElement) => {
    const inner = content.querySelector<HTMLElement>("#inner");
    const root = inner?.shadowRoot;
    if (inner === null || inner === undefined || root === null || root === undefined) {
      throw new Error("no inner object");
    }
    return { inner, root, object: root.querySelector<HTMLElement>(".object") as HTMLElement };
  };
  const mount = async (content: HTMLElement) => {
    const view = await mountComponent(threeDfy, {
      attrs: { view: "30 0", motion: "none", thickness: "10" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 60px";
    await during(500);
    return view;
  };
  const movedOf = (object: HTMLElement) => {
    const moved = /^translate\((-?[\d.]+)px, (-?[\d.]+)px\)$/.exec(object.style.transform);
    if (moved === null) throw new Error(`not moved: ${object.style.transform}`);
    return { x: Number(moved[1]), y: Number(moved[2]) };
  };

  it("is read as it is laid out, whatever way it is turned", async () => {
    for (const turn of ["rotate(0deg)", "rotate(90deg)", "rotate(-140deg)"]) {
      const content = turning(turn);
      const view = await mount(content);
      const { root } = innerOf(content);
      // Its body is the bar's own box, 20 by 60, not the box the turned bar takes on screen.
      const glaze = root.querySelector<HTMLElement>(".glaze");
      expect(glaze?.style.width, turn).toBe("20px");
      expect(glaze?.style.height, turn).toBe("60px");
      expect(glaze?.style.left, turn).toBe("0px");
      expect(root.querySelector(".scene")?.hasAttribute("data-plain"), turn).toBe(false);
      expect(canvasOf(root).width, turn).toBeGreaterThan(0);
      await view.unmount();
      document.body.replaceChildren();
    }
  });

  it("leans the way the outer object is turned, not the way the page turned it", async () => {
    // The outer object shows its right side: on the page, every inner face moves to the left.
    const moved = async (turn: string) => {
      const content = turning(turn);
      const view = await mount(content);
      const at = movedOf(innerOf(content).object);
      await view.unmount();
      document.body.replaceChildren();
      return at;
    };
    const base = await moved("rotate(0deg)");
    expect(base.x).toBeLessThan(-5);
    expect(base.y).toBeCloseTo(0, 0);
    // Turned a quarter clockwise, "left on the page" is "down" in the bar's own plane.
    const turned = await moved("rotate(90deg)");
    expect(turned.x).toBeCloseTo(0, 0);
    expect(turned.y).toBeCloseTo(-base.x, 0);
    // Upside down, it is "right".
    const flipped = await moved("rotate(180deg)");
    expect(flipped.x).toBeCloseTo(-base.x, 0);
    expect(flipped.y).toBeCloseTo(0, 0);
  });

  it("is lit from the same place as everything else", async () => {
    const lightOf = (root: ShadowRoot) => {
      const lights = root.querySelector<HTMLElement>(".lights");
      return {
        x: Number(lights?.style.getPropertyValue("--lx")),
        y: Number(lights?.style.getPropertyValue("--ly")),
      };
    };
    const lit = async (turn: string) => {
      const content = turning(turn);
      const view = await mount(content);
      const light = lightOf(innerOf(content).root);
      await view.unmount();
      document.body.replaceChildren();
      return light;
    };
    const usual = await lit("rotate(0deg)");
    const turned = await lit("rotate(90deg)");
    // The light of the page, seen from a plane turned a quarter clockwise.
    expect(turned.x).toBeCloseTo(usual.y, 1);
    expect(turned.y).toBeCloseTo(-usual.x, 1);
  });

  it("follows the turn as it changes", async () => {
    const content = turning("rotate(0deg)");
    await mount(content);
    const { object } = innerOf(content);
    const before = movedOf(object);
    (content.querySelector("#turn") as HTMLElement).style.transform = "rotate(90deg)";
    (content.querySelector("#inner") as HTMLElement).setAttribute("data-turned", "");
    await during(400);
    const after = movedOf(object);
    expect(after.y).toBeCloseTo(-before.x, 0);
  });

  it("stays plain content where the turn cannot be followed", async () => {
    const content = turning("rotateX(40deg)");
    const view = await mount(content);
    const { root, object, inner } = innerOf(content);
    expect(root.querySelector(".scene")?.hasAttribute("data-plain")).toBe(true);
    expect(object.style.transform).toBe("none");
    expect(canvasOf(root).width).toBe(0);
    expect(getComputedStyle(root.querySelector(".lights") as Element).display).toBe("none");
    // The content is still there, and the outer object is drawn as usual.
    expect(inner.querySelector("#bar")?.getBoundingClientRect().width).toBeGreaterThan(0);
    expect(canvasOf(view.shadowRoot).width).toBeGreaterThan(0);
  });
});
