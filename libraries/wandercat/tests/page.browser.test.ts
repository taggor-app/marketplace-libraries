/**
 * The page reader against a real browser's layout, fonts and colors: what is visible is solid,
 * what is hidden or blends in is air.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { newWalker, stepWalker, STILL } from "../shared/body/body";
import { catBody } from "../shared/cat/cat";
import { pageSource, readPage } from "../shared/world/page";
import { STEP } from "../shared/theater/scene";
import type { Rect } from "../shared/core/shapes";
import type { Grid } from "../shared/world/world";

const PAGE = `
  <style>
    body { margin: 0; background: #0b0b12; font-family: Arial, sans-serif; }
    .at { position: absolute; }
  </style>
  <div class="at" id="red" style="left: 20px; top: 40px; width: 100px; height: 60px; background: #e5243b"></div>
  <div class="at" id="hollow" style="left: 150px; top: 40px; width: 100px; height: 60px; border: 4px solid #fff; box-sizing: border-box"></div>
  <div class="at" id="ghost-border" style="left: 280px; top: 40px; width: 100px; height: 60px; border: 4px solid #0b0b12; box-sizing: border-box"></div>
  <div class="at" id="dome" style="left: 20px; top: 140px; width: 200px; height: 100px; background: #3a7bff; border-radius: 100px 100px 0 0"></div>
  <div class="at" id="faded" style="left: 250px; top: 140px; width: 100px; height: 60px; background: #e5243b; opacity: 0.04"></div>
  <div class="at" id="hidden" style="left: 380px; top: 140px; width: 100px; height: 60px; background: #e5243b; visibility: hidden"></div>
  <div class="at" id="none" style="left: 380px; top: 220px; width: 100px; height: 60px; background: #e5243b; display: none"></div>
  <div class="at" id="fixed" style="position: fixed; left: 500px; top: 40px; width: 100px; height: 60px; background: #e5243b"></div>
  <div class="at" id="word" style="left: 20px; top: 280px; font-size: 96px; font-weight: 700; line-height: 1; color: #fff">IO</div>
  <div class="at" id="ghost-word" style="left: 250px; top: 280px; font-size: 96px; font-weight: 700; line-height: 1; color: #0b0b12">II</div>
  <div class="at" id="light" style="left: 0; top: 420px; width: 700px; height: 300px; background: #fff">
    <div class="at" style="left: 20px; top: 20px; font-size: 96px; font-weight: 700; line-height: 1; color: #111">I</div>
    <div class="at" style="left: 150px; top: 20px; font-size: 96px; font-weight: 700; line-height: 1; color: #fff">I</div>
    <div class="at" style="left: 300px; top: 20px; width: 100px; height: 60px; background: #f5f5f7"></div>
    <canvas class="at" width="40" height="40" style="left: 450px; top: 20px"></canvas>
  </div>
  <div class="at" id="shadow-host" style="left: 20px; top: 760px; width: 100px; height: 60px"></div>
  <wc-cat class="at" style="display: block; left: 150px; top: 760px; width: 100px; height: 60px; background: #e5243b"></wc-cat>
  <div class="at" id="collapsed" style="left: 500px; top: 140px; width: 160px; max-height: 0; overflow: hidden">
    <div style="width: 120px; height: 60px; background: #e5243b"></div>
  </div>
  <div class="at" id="carousel" style="left: 500px; top: 220px; width: 100px; height: 60px; overflow: hidden">
    <div style="display: flex; width: 300px">
      <div style="flex: 0 0 100px; height: 60px; background: #e5243b"></div>
      <div style="flex: 0 0 100px; height: 60px; background: #3a7bff"></div>
      <div style="flex: 0 0 100px; height: 60px; font-size: 48px; color: #fff">II</div>
    </div>
  </div>
  <div class="at" id="clipped-across" style="left: 20px; top: 860px; width: 200px; overflow-x: clip">
    <div style="width: 100px; height: 60px; background: #e5243b"></div>
    <div style="font-size: 48px; font-weight: 700; line-height: 1; color: #fff">II</div>
    <div style="width: 300px; height: 40px; background: #3a7bff"></div>
  </div>
  <div style="height: 1100px"></div>
`;

let grid: Grid;
const view = (): Rect => ({ x: scrollX, y: scrollY, width: innerWidth, height: innerHeight });

beforeEach(async () => {
  document.body.innerHTML = PAGE;
  const host = document.querySelector("#shadow-host");
  const root = host?.attachShadow({ mode: "open" });
  const inner = document.createElement("div");
  inner.style.cssText = "width: 100px; height: 60px; background: #e5243b";
  root?.append(inner);
  await document.fonts.ready;
  grid = readPage(view());
});

afterEach(() => {
  document.body.replaceChildren();
});

describe("readPage", () => {
  it("leaves what a clipping box cuts off as air: a collapsed panel, a carousel's other slides", () => {
    // The collapsed panel's content would cover 500..620 × 140..200.
    expect(grid.solidAt(560, 170)).toBe(false);
    // The carousel shows its first slide only.
    expect(grid.solidAt(550, 250)).toBe(true);
    expect(grid.solidAt(650, 250)).toBe(false);
    expect(grid.solidAt(750, 250)).toBe(false);
  });

  it("clips one axis only when a box clips one: what overflow-x: clip leaves in view is ground", () => {
    // The red box and the letters show in full; the wide bar is cut at the box's right side.
    expect(grid.solidAt(70, 890)).toBe(true);
    expect(grid.solidAt(26, 945)).toBe(true);
    expect(grid.solidAt(150, 990)).toBe(true);
    expect(grid.solidAt(260, 990)).toBe(false);
  });

  it("covers the whole page with cells", () => {
    expect(grid.columns * grid.cell).toBeGreaterThanOrEqual(document.documentElement.scrollWidth);
    expect(grid.rows * grid.cell).toBeGreaterThanOrEqual(document.documentElement.scrollHeight);
  });

  it("makes a red box on a dark page solid, all of it", () => {
    expect(grid.solidAt(22, 42)).toBe(true);
    expect(grid.solidAt(70, 70)).toBe(true);
    expect(grid.solidAt(118, 98)).toBe(true);
    expect(grid.solidAt(70, 36)).toBe(false);
  });

  it("makes a white border a hollow ring", () => {
    expect(grid.solidAt(200, 41)).toBe(true);
    expect(grid.solidAt(151, 70)).toBe(true);
    expect(grid.solidAt(200, 70)).toBe(false);
  });

  it("leaves a border in the page's own color as air", () => {
    expect(grid.solidAt(330, 41)).toBe(false);
  });

  it("rounds a dome's top", () => {
    expect(grid.solidAt(120, 142)).toBe(true);
    expect(grid.solidAt(24, 144)).toBe(false);
    expect(grid.solidAt(24, 236)).toBe(true);
  });

  it("leaves faint, hidden and undisplayed boxes as air", () => {
    expect(grid.solidAt(300, 170)).toBe(false);
    expect(grid.solidAt(430, 170)).toBe(false);
    expect(grid.solidAt(430, 250)).toBe(false);
  });

  it("leaves out what is fixed to the screen", () => {
    expect(grid.solidAt(550, 70)).toBe(false);
  });

  it("counts a frosted or mostly opaque layer stuck to the screen as hiding what is under it", () => {
    const bar = (style: string) => {
      const element = document.createElement("div");
      element.style.cssText = `position: fixed; left: 0; top: 0; width: 100%; height: 50px; ${style}`;
      document.body.append(element);
      let found: readonly Rect[] = [];
      readPage(view(), { covers: (covers) => (found = covers) });
      element.remove();
      // The page's own fixed box is a cover too: count only full-width ones.
      return found.filter((cover) => cover.width === innerWidth).length;
    };
    expect(bar("background: rgb(11 11 18 / 0.88)")).toBe(1);
    expect(bar("background: rgb(11 11 18 / 0.5); backdrop-filter: blur(12px)")).toBe(1);
    expect(bar("background: rgb(11 11 18 / 0.5)")).toBe(0);
    expect(bar("background: transparent")).toBe(0);
  });

  it("makes the letters of visible text solid in their own shape", () => {
    const word = document.querySelector("#word")?.getBoundingClientRect();
    if (word === undefined) throw new Error("no word");
    const middle = word.top + scrollY + word.height * 0.55;
    // Along the line through the middle of "IO": the I's stem, then the O's ring around its hole.
    const row = Array.from({ length: Math.ceil(word.width) }, (_, dx) =>
      grid.solidAt(word.left + dx, middle),
    );
    const runs = row.reduce<number>(
      (count, solid, at) => count + (solid && !row[at - 1] ? 1 : 0),
      0,
    );
    expect(runs).toBe(3);
    // Above the letters is air.
    expect(grid.solidAt(word.left + 10, word.top + scrollY + 2)).toBe(false);
  });

  it("leaves text in the page's own color as air", () => {
    const word = document.querySelector("#ghost-word")?.getBoundingClientRect();
    if (word === undefined) throw new Error("no word");
    let solid = 0;
    for (let dx = 0; dx < word.width; dx += 2) {
      for (let dy = 0; dy < word.height; dy += 2) {
        if (grid.solidAt(word.left + dx, word.top + scrollY + dy)) solid++;
      }
    }
    expect(solid).toBe(0);
  });

  it("on a white section: dark text and a card a shade off white are solid, white text and the section itself are air", () => {
    const column = (x: number) =>
      Array.from({ length: 96 }, (_, dy) => grid.solidAt(x, 440 + dy)).some(Boolean);
    expect(column(36)).toBe(true);
    expect(column(166)).toBe(false);
    expect(grid.solidAt(350, 470)).toBe(true);
    expect(grid.solidAt(600, 600)).toBe(false);
  });

  it("makes a canvas solid, as content whose colors it cannot read", () => {
    expect(grid.solidAt(470, 460)).toBe(true);
  });

  it("reads into other components' open shadow roots", () => {
    expect(grid.solidAt(70, 790)).toBe(true);
  });

  it("leaves out the elements it is told to skip (the theater's own components), and only those", () => {
    expect(grid.solidAt(200, 790)).toBe(true);
    const own = document.querySelector("wc-cat");
    const skipping = readPage(view(), { skip: (element) => element === own });
    expect(skipping.solidAt(200, 790)).toBe(false);
  });
});

describe("pageSource", () => {
  it("is walled at the page's sides and floored at its bottom", () => {
    const world = pageSource().world(view());
    expect(world.solidAt(-1, 100)).toBe(true);
    expect(world.solidAt(10, document.documentElement.scrollHeight + 2)).toBe(true);
  });

  it("reads the page again after it changes", async () => {
    const source = pageSource();
    expect(source.world(view()).solidAt(300, 300)).toBe(false);
    const changed = new Promise<void>((resolve) => {
      const stop = source.watch?.(() => {
        stop?.();
        resolve();
      });
    });
    const ghost = document.querySelector<HTMLElement>("#ghost-word");
    if (ghost !== null) ghost.style.color = "#ffd34d";
    await changed;
    const word = ghost?.getBoundingClientRect();
    let solid = 0;
    for (let dx = 0; dx < (word?.width ?? 0); dx += 2) {
      if (source.world(view()).solidAt((word?.left ?? 0) + dx, (word?.top ?? 0) + scrollY + 50)) {
        solid++;
      }
    }
    expect(solid).toBeGreaterThan(5);
  });

  it("lets a cat land on a box of the real page", () => {
    const body = catBody(1);
    const world = pageSource().world(view());
    const walker = newWalker(60, 0, body);
    for (let t = 0; t < 1; t += STEP) stepWalker(walker, STILL, world, body, STEP);
    expect(walker.mode).toBe("ground");
    expect(walker.hipGround).toBe(40);
    expect(walker.chestGround).toBe(40);
    expect(walker.y + body.height).toBeCloseTo(40, 0);
  });
});
