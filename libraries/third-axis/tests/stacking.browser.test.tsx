/**
 * The light laid over the boxes of the content follows the order the browser paints them in:
 * what is on top in the page stays on top once it has depth. Only a browser paints, so this runs
 * in Chromium.
 */
import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import threeDfy from "../components/3dfy/src/index";
import { block, during, pictureOf } from "./support";

afterEach(async () => {
  await cleanup();
  document.body.replaceChildren();
});

/** A slider: a track, a fill in it and a thumb over the fill's end. */
const slider = (fill: string, thumb: string) =>
  block(
    "width: 360px; padding: 40px 30px; background: #1a1917",
    `<div id="track" style="position: relative; height: 26px; border-radius: 13px; background: #2a2725">
       <div id="fill" ${fill} style="position: absolute; inset: 4px auto 4px 5px; width: 58%; border-radius: 10px; background: #c9673a"></div>
       <div id="thumb" ${thumb} style="position: absolute; left: 59%; top: 50%; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; background: #55514d"></div>
     </div>`,
  );

const mount = async (content: HTMLElement) => {
  const view = await mountComponent(threeDfy, {
    attrs: { view: "front", motion: "none", shadow: "0" },
    slots: { default: content },
  });
  view.element.style.cssText = "display: inline-block; margin: 30px";
  // Past its first drawing and the fade it arrives with.
  await during(200);
  await Promise.all(
    view
      .query(".scene")
      .getAnimations()
      .map((animation) => animation.finished),
  );
  await during(60);
  return view;
};

/** The lights of an object in the order they are stacked, each with the boxes cut out of it. */
const lightsOf = (root: ShadowRoot) =>
  [...root.querySelectorAll<HTMLElement>(".holder")].map((holder) => {
    const relief = holder.querySelector<HTMLElement>(".relief");
    if (relief === null) throw new Error("a holder without a light");
    return { relief, cutters: holder.querySelectorAll(".cutter").length };
  });

/** The light that lies over an element of the content. */
const lightOver = (root: ShadowRoot, element: Element) => {
  const wanted = element.getBoundingClientRect();
  const lights = lightsOf(root);
  const index = lights.findIndex(({ relief }) => {
    const rect = relief.getBoundingClientRect();
    return (
      Math.abs(rect.left - wanted.left) < 1 &&
      Math.abs(rect.top - wanted.top) < 1 &&
      Math.abs(rect.width - wanted.width) < 1
    );
  });
  const found = lights[index];
  if (found === undefined) throw new Error("no light over the element");
  return { ...found, index };
};

const near = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) =>
  Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));

describe("a thumb over a slider's fill", () => {
  it("is drawn exactly as if the fill under it had no light of its own", async () => {
    // The thumb takes no light itself here, so any change to it could only come from the fill.
    const lit = slider("", 'data-ta-relief="flat"');
    const withLight = await mount(lit);
    const thumb = lit.querySelector("#thumb")?.getBoundingClientRect();
    const fill = lit.querySelector("#fill")?.getBoundingClientRect();
    if (thumb === undefined || fill === undefined) throw new Error("no slider");
    const litPicture = await pictureOf(withLight.element);

    const plain = slider('data-ta-relief="flat"', 'data-ta-relief="flat"');
    const withoutLight = await mount(plain);
    const plainThumb = plain.querySelector("#thumb")?.getBoundingClientRect();
    const plainFill = plain.querySelector("#fill")?.getBoundingClientRect();
    if (plainThumb === undefined || plainFill === undefined) throw new Error("no slider");
    const plainPicture = await pictureOf(withoutLight.element);

    // Over the thumb: its middle, and its left half, which lies over the fill's end.
    for (const [dx, dy] of [
      [17, 17],
      [8, 17],
      [10, 9],
      [10, 25],
    ] as const) {
      expect(
        near(
          litPicture(thumb.left + dx, thumb.top + dy),
          plainPicture(plainThumb.left + dx, plainThumb.top + dy),
        ),
        `thumb at ${String(dx)},${String(dy)}`,
      ).toBeLessThanOrEqual(2);
    }
    // The thumb is the thumb's own gray, not the fill's orange.
    const middle = litPicture(thumb.left + 17, thumb.top + 17);
    expect(Math.abs(middle.r - middle.b)).toBeLessThan(40);
    // And the fill did get its light, where nothing covers it.
    expect(
      near(
        litPicture(fill.left + 40, fill.top + 2),
        plainPicture(plainFill.left + 40, plainFill.top + 2),
      ),
    ).toBeGreaterThan(6);
  });

  it("has its light stacked over the fill's, which is cut out under it", async () => {
    const content = slider("", "");
    const view = await mount(content);
    const track = lightOver(view.shadowRoot, content.querySelector("#track") as Element);
    const fill = lightOver(view.shadowRoot, content.querySelector("#fill") as Element);
    const thumb = lightOver(view.shadowRoot, content.querySelector("#thumb") as Element);
    expect(track.index).toBeLessThan(fill.index);
    expect(fill.index).toBeLessThan(thumb.index);
    expect(thumb.cutters).toBe(0);
    expect(fill.cutters).toBe(1);
    // The track lies under both.
    expect(track.cutters).toBe(2);
    expect(thumb.relief.dataset.kind).toBe("dome");
  });
});

describe("the order of the lights", () => {
  const tile = (id: string, style: string) =>
    `<div id="${id}" style="width: 90px; height: 60px; border-radius: 8px; ${style}"></div>`;
  const stage = (inner: string) =>
    block(
      "position: relative; width: 300px; height: 200px; padding: 20px; background: #111827",
      inner,
    );

  it("follows the tree for boxes that overlap in the normal flow", async () => {
    const content = stage(
      tile("first", "background: #2563eb") +
        tile("second", "margin: -30px 0 0 40px; background: #f97316"),
    );
    const view = await mount(content);
    const first = lightOver(view.shadowRoot, content.querySelector("#first") as Element);
    const second = lightOver(view.shadowRoot, content.querySelector("#second") as Element);
    expect(first.index).toBeLessThan(second.index);
    expect(first.cutters).toBe(1);
    expect(second.cutters).toBe(0);
  });

  it("puts a positioned box over one in the normal flow that comes after it", async () => {
    const content = stage(
      tile("badge", "position: absolute; left: 60px; top: 40px; background: #f97316") +
        tile("picture", "width: 200px; height: 120px; background: #2563eb"),
    );
    const view = await mount(content);
    const badge = lightOver(view.shadowRoot, content.querySelector("#badge") as Element);
    const picture = lightOver(view.shadowRoot, content.querySelector("#picture") as Element);
    expect(picture.index).toBeLessThan(badge.index);
    expect(picture.cutters).toBe(1);
    expect(badge.cutters).toBe(0);
  });

  it("puts a box with a negative z-index under everything, wherever it is in the tree", async () => {
    const content = stage(
      tile("front", "position: relative; background: #2563eb") +
        tile(
          "behind",
          "position: absolute; left: 50px; top: 40px; z-index: -1; background: #f97316",
        ),
    );
    const view = await mount(content);
    const front = lightOver(view.shadowRoot, content.querySelector("#front") as Element);
    const behind = lightOver(view.shadowRoot, content.querySelector("#behind") as Element);
    expect(behind.index).toBeLessThan(front.index);
    expect(behind.cutters).toBe(1);
    expect(front.cutters).toBe(0);
  });

  it("puts the higher z-index on top, whatever the order of the tree", async () => {
    const content = stage(
      tile("high", "position: absolute; left: 20px; top: 20px; z-index: 5; background: #2563eb") +
        tile("low", "position: absolute; left: 60px; top: 40px; z-index: 1; background: #f97316"),
    );
    const view = await mount(content);
    const high = lightOver(view.shadowRoot, content.querySelector("#high") as Element);
    const low = lightOver(view.shadowRoot, content.querySelector("#low") as Element);
    expect(low.index).toBeLessThan(high.index);
    expect(low.cutters).toBe(1);
    expect(high.cutters).toBe(0);
  });

  it("keeps what is inside a stacking context with it, whatever its own z-index", async () => {
    // The child's z-index of 99 counts only inside its parent, which is under the other tile.
    const content = stage(
      `<div id="group" style="position: absolute; left: 20px; top: 20px; z-index: 1; width: 120px; height: 90px">${tile("child", "position: relative; z-index: 99; background: #2563eb")}</div>` +
        tile("over", "position: absolute; left: 60px; top: 40px; z-index: 2; background: #f97316"),
    );
    const view = await mount(content);
    const child = lightOver(view.shadowRoot, content.querySelector("#child") as Element);
    const over = lightOver(view.shadowRoot, content.querySelector("#over") as Element);
    expect(child.index).toBeLessThan(over.index);
    expect(child.cutters).toBe(1);
    expect(over.cutters).toBe(0);
  });

  it("leaves a light whole when nothing covers it", async () => {
    const content = stage(
      tile("one", "background: #2563eb") + tile("two", "margin-top: 30px; background: #f97316"),
    );
    const view = await mount(content);
    for (const light of lightsOf(view.shadowRoot)) expect(light.cutters).toBe(0);
  });
});
