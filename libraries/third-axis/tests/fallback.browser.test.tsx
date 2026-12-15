/**
 * Without WebGL an object keeps its pose, its light and a body made of CSS, and under reduced
 * motion it holds its view, still. Each needs the page's workshop to start in that state, so they
 * have a file (and so a page) of their own.
 */
import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import threeDfy from "../components/3dfy/src/index";
import { taWorkshop } from "../shared/dom/workshop";
import { block, canvasOf, during, settle } from "./support";

const realContext = HTMLCanvasElement.prototype.getContext;
const realMedia = window.matchMedia;

// Set by hand, not as spies: the page's workshop reads both once, when its first object joins.
beforeAll(() => {
  // A browser with no WebGL 2: every other kind of canvas still works.
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    kind: string,
    ...rest: unknown[]
  ) {
    if (kind === "webgl2") return null;
    return (realContext as (...args: unknown[]) => RenderingContext | null).call(
      this,
      kind,
      ...rest,
    );
  } as typeof realContext;
  // A visitor who asks for less motion.
  window.matchMedia = (query: string) =>
    query.includes("prefers-reduced-motion")
      ? ({
          matches: true,
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        } as unknown as MediaQueryList)
      : realMedia.call(window, query);
});

afterAll(() => {
  HTMLCanvasElement.prototype.getContext = realContext;
  window.matchMedia = realMedia;
});

afterEach(async () => {
  await cleanup();
  document.body.replaceChildren();
});

describe("without WebGL", () => {
  it("keeps the pose and draws the body as shadows that follow the content's corners", async () => {
    const content = block("width: 220px; height: 64px; border-radius: 32px; background: #f97316");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom", thickness: "30" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    expect(taWorkshop().renderer).toBeNull();
    expect(view.query(".scene").hasAttribute("data-flat")).toBe(true);
    expect(view.query(".object").style.transform).toContain("rotateX(");
    const edge = view.query(".edge");
    const shadows = getComputedStyle(edge).boxShadow;
    expect(shadows).not.toBe("none");
    // The extrusion is in the content's own color, and its corners are the content's.
    expect(shadows).toContain("rgb(");
    expect(getComputedStyle(edge).borderTopLeftRadius).toBe("32px");
    expect(getComputedStyle(view.query(".frame")).display).toBe("none");
    expect(canvasOf(view.shadowRoot).width).toBe(0);
  });

  it("says it is ready with its CSS body, and shows", async () => {
    const view = await mountComponent(threeDfy, {
      slots: { default: block("width: 200px; height: 100px; background: #be123c") },
    });
    await settle();
    expect(view.events.filter((event) => event.name === "ready")).toEqual([
      { name: "ready", detail: { drawn: "fallback" } },
    ]);
    expect(view.query(".scene").hasAttribute("data-wait")).toBe(false);
  });

  it("still lights the face and the boxes inside", async () => {
    const card = block(
      "width: 260px; padding: 20px; background: #111827; color: #fff; border-radius: 16px",
      `<span style="display: inline-block; background: #f97316; padding: 3px 10px">New</span>`,
    );
    const view = await mountComponent(threeDfy, { slots: { default: card } });
    await settle();
    expect(view.queryAll(".relief")).toHaveLength(1);
    expect(getComputedStyle(view.query(".glaze")).boxShadow).not.toBe("none");
  });
});

describe("under reduced motion", () => {
  it("holds its view and does not follow the pointer", async () => {
    const content = block("width: 240px; height: 160px; background: #0f766e");
    const view = await mountComponent(threeDfy, {
      attrs: { view: "bottom-left", motion: "tilt" },
      slots: { default: content },
    });
    view.element.style.cssText = "display: inline-block; margin: 80px";
    await settle();
    expect(taWorkshop().calm).toBe(true);
    const rest = view.query(".object").style.transform;
    expect(rest).toContain("rotateX(");
    await userEvent.hover(content, { position: { x: 150, y: 60 } });
    await during(400);
    expect(view.query(".object").style.transform).toBe(rest);
  });

  it("does not float", async () => {
    const view = await mountComponent(threeDfy, {
      attrs: { view: "front", motion: "float" },
      slots: { default: block("width: 240px; height: 160px; background: #0f766e") },
    });
    await during(300);
    expect(view.query(".object").style.transform).toBe("none");
    expect(view.query(".object").hasAttribute("data-moving")).toBe(false);
  });
});
