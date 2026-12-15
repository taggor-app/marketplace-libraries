/**
 * The weather against a real browser's layout, fonts and colors: snow rests on the tops of the
 * glyphs of a heading, rain runs down the border of a card, and a storm darkens the background but
 * never what stands on it.
 */
import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import rain from "../components/rain/src/index";
import snow from "../components/snow/src/index";
import { readPage } from "../shared/page/reader";
import { Relief } from "../shared/page/relief";
import { station } from "../shared/stage/station";
import { runDownWall } from "../shared/weather/runlet";

const view = () => ({ x: scrollX, y: scrollY, width: innerWidth, height: innerHeight });
/**
 * Waits until the station has read the page as it is now: a point known to be solid is, and one
 * known to be air (solid on the test's page before) is not.
 */
const settle = async (x: number, y: number, air = { x: 300, y: 250 }) => {
  for (let tries = 0; tries < 60; tries++) {
    await new Promise((done) => setTimeout(done, 100));
    const grid = station().reading?.grid;
    if (grid?.solidAt(x, y) === true && !grid.solidAt(air.x, air.y)) return;
  }
  throw new Error("the page was never read again");
};

beforeEach(() => {
  document.body.style.cssText = "margin: 0; background: #ffffff; font-family: Arial, sans-serif";
});

afterEach(async () => {
  await cleanup();
  document.body.replaceChildren();
  scrollTo(0, 0);
});

/** The pixel of the weather's canvas at a page point, as RGBA. */
const pixel = (x: number, y: number): readonly number[] => {
  const stage = station();
  const { ratio } = stage.origin;
  const pen = stage.canvas.getContext("2d");
  if (pen === null) throw new Error("no canvas");
  return Array.from(
    pen.getImageData(
      Math.round((x - stage.origin.x) * ratio),
      Math.round((y - stage.origin.y) * ratio),
      1,
      1,
    ).data,
  );
};

/** The rest on top of the first ink met going down a column of the page at `x`. */
const topRest = (x: number): number => {
  const { relief } = station().ground!;
  const column = Math.floor((x - relief.left) / relief.cell);
  let row = 0;
  while (row < relief.grid.rows && !relief.grid.solidCell(column, row)) row++;
  return relief.nearest(column, row, 0);
};

describe("the page as the weather reads it", () => {
  it("makes glyphs, borders and pictures solid; hidden and fixed things are air", async () => {
    document.body.innerHTML = `
      <h1 style="position: absolute; left: 20px; top: 40px; margin: 0; font-size: 120px; line-height: 1">T</h1>
      <div style="position: absolute; left: 300px; top: 40px; width: 200px; height: 100px; border: 4px solid #000; box-sizing: border-box"></div>
      <canvas width="900" height="700" style="position: absolute; left: 0; top: 400px"></canvas>
      <div style="position: absolute; left: 600px; top: 40px; width: 80px; height: 80px; background: #000; visibility: hidden"></div>
      <div style="position: fixed; left: 700px; top: 40px; width: 80px; height: 80px; background: #000"></div>`;
    await document.fonts.ready;
    const reading = readPage(view());
    const { grid } = reading;
    const t = document.querySelector("h1")!.getBoundingClientRect();
    // The bar of the T is solid; the air beside its stem is not.
    expect(grid.solidAt(t.left + t.width / 2, t.top + t.height * 0.3)).toBe(true);
    expect(grid.solidAt(t.left + 8, t.top + t.height * 0.7)).toBe(false);
    // A border is solid, the inside of the box is air.
    expect(grid.solidAt(302, 90)).toBe(true);
    expect(grid.solidAt(400, 90)).toBe(false);
    // A picture is solid however large, and it is a pane.
    expect(grid.solidAt(450, 700)).toBe(true);
    expect(reading.panes.map((pane) => pane.element.localName)).toEqual(["canvas"]);
    expect(grid.solidAt(640, 80)).toBe(false);
    expect(grid.solidAt(740, 80)).toBe(false);
  });
});

describe("snow on a heading", () => {
  it("rests on the tops of the glyphs, above them, never over them", async () => {
    document.body.innerHTML = `<h1 style="margin: 200px 0 0 40px; font-size: 140px; line-height: 1; font-weight: 900; color: #111">TEMPO</h1>`;
    await document.fonts.ready;
    await mountComponent(snow, { attrs: { start: "settled", depth: "14", amount: "100" } });
    const box = document.querySelector("h1")!.getBoundingClientRect();
    await settle(box.left + 140 * 0.3, box.top + box.height * 0.3, { x: 5, y: 100 });
    const stage = station();
    stage.calm = true;
    stage.step(1 / 60);
    const ground = stage.ground!;
    const { relief } = ground;
    // Under reduced motion nothing falls: the snow lies settled.
    expect(stage.systems.snow.flakes).toHaveLength(0);
    const heading = document.querySelector("h1")!.getBoundingClientRect();
    // The bar of the first T: the topmost ink at its middle.
    const x = heading.left + 140 * 0.3;
    const column = Math.floor((x - relief.left) / relief.cell);
    let row = 0;
    while (row < relief.grid.rows && !relief.grid.solidCell(column, row)) row++;
    const rest = relief.nearest(column, row, 0);
    expect(rest).toBeGreaterThanOrEqual(0);
    const depth = ground.snow.depth[rest]!;
    expect(depth).toBeGreaterThan(4);
    expect(depth).toBeLessThanOrEqual(14);
    // The snow lies on the ink: white just above the glyph's top, the glyph itself left alone.
    const top = relief.y(rest);
    const above = pixel(x, top - depth / 2);
    expect(above[3]).toBeGreaterThan(200);
    expect(Math.min(above[0]!, above[1]!, above[2]!)).toBeGreaterThan(220);
    expect(pixel(x, top + 8)[3]).toBe(0);
    // Every rest of the heading holds its snow in the air above it.
    for (let i = 0; i < relief.count; i++) {
      const lying = ground.snow.depth[i]!;
      if (lying <= 0) continue;
      for (let y = relief.y(i) - lying + 1; y < relief.y(i); y += 1) {
        expect(relief.grid.solidAt(relief.x(i), y)).toBe(false);
      }
    }
  });
});

describe("rain on a card", () => {
  it("runs down the side of a rounded card and hangs at its bottom corner", async () => {
    document.body.innerHTML = `<div id="card" style="position: absolute; left: 100px; top: 120px; width: 300px; height: 200px; border: 2px solid #111; border-radius: 18px; box-sizing: border-box"></div>`;
    const card = document.getElementById("card")!.getBoundingClientRect();
    const relief = new Relief(readPage(view()).grid);
    // The rightmost rest of the card's top ledge: where water goes over the edge.
    const top = relief.nearest(
      Math.floor((card.left + card.width / 2) / relief.cell),
      Math.floor(card.top / relief.cell),
      1,
    );
    const end = relief.ledgeEnd[relief.ledgeOf[top]!]!;
    let at = { x: relief.x(end) + relief.cell, y: relief.y(end) + relief.cell / 2 };
    const path: { x: number; y: number }[] = [];
    for (let step = 0; step < 400; step++) {
      const next = runDownWall(relief.grid, at.x, at.y, 1, 2);
      path.push(next);
      at = next;
      if (next.next !== "wall") {
        expect(next.next).toBe("hang");
        break;
      }
    }
    const right = card.left + card.width;
    // Down the straight side, it hugs the border.
    for (const point of path) {
      if (point.y > card.top + 20 && point.y < card.top + card.height - 20) {
        expect(Math.abs(point.x - right)).toBeLessThan(4);
      }
    }
    // It hangs under the bottom corner, tucked in along its curve.
    expect(at.y).toBeGreaterThan(card.top + card.height - 18);
    expect(at.y).toBeLessThan(card.top + card.height + 4);
    expect(at.x).toBeLessThan(right);
  });
});

describe("rain as a storm", () => {
  it("darkens the background behind the page, never a box on it", async () => {
    document.body.innerHTML = `<div style="position: absolute; left: 100px; top: 100px; width: 80px; height: 80px; background: #111"></div>`;
    await mountComponent(rain, { attrs: { storm: "", drip: "off", puddles: "off", beads: "off" } });
    await settle(140, 140);
    const stage = station();
    stage.calm = true;
    stage.step(1 / 60);
    expect(stage.presence.storm).toBe(1);
    // The open background takes the storm's dusk; the box keeps its own color.
    expect(pixel(400, 300)[3]).toBeGreaterThan(20);
    expect(pixel(140, 140)[3]).toBe(0);
  });

  it("brings no storm unless the rain asks for one", async () => {
    document.body.innerHTML = `<div style="position: absolute; left: 100px; top: 100px; width: 80px; height: 80px; background: #111"></div>`;
    await mountComponent(rain, { attrs: { drip: "off", puddles: "off", beads: "off" } });
    await settle(140, 140);
    const stage = station();
    stage.calm = true;
    stage.step(1 / 60);
    expect(stage.presence.storm).toBe(0);
  });
});

describe("the page changes under the weather", () => {
  it("takes the snow along with a heading that the page moves", async () => {
    document.body.innerHTML = `<div id="above" style="height: 40px"></div><h1 style="margin: 160px 0 0 40px; font-size: 140px; line-height: 1; font-weight: 900; color: #111">TEMPO</h1>`;
    await document.fonts.ready;
    await mountComponent(snow, { attrs: { start: "settled", depth: "14", amount: "100" } });
    const heading = document.querySelector("h1")!;
    const box = heading.getBoundingClientRect();
    const x = box.left + 140 * 0.3;
    await settle(x, box.top + box.height * 0.3, { x: 5, y: 100 });
    const stage = station();
    stage.calm = true;
    stage.step(1 / 60);
    // The pointer melted some of it: a depth no fresh snowfall would leave.
    const before = topRest(x);
    stage.ground!.snow.depth[before] = 3.25;
    const y = stage.ground!.relief.y(before);

    document.getElementById("above")!.style.height = "158px";
    await settle(x, box.top + 118 + box.height * 0.3, { x, y: y + 4 });
    const after = topRest(x);
    expect(stage.ground!.relief.y(after)).toBe(y + 118);
    expect(stage.ground!.snow.depth[after]).toBeCloseTo(3.25, 5);
    // It is drawn where the heading is now, and no longer where it was.
    stage.step(1 / 60);
    expect(pixel(x, y + 118 - 1.5)[3]).toBeGreaterThan(200);
    expect(pixel(x, y - 1.5)[3]).toBe(0);
  });

  it("leaves nothing behind when the snow is taken off the page", async () => {
    document.body.innerHTML = `<div style="position: absolute; left: 100px; top: 200px; width: 300px; height: 80px; background: #111"></div>`;
    const snowing = await mountComponent(snow, { attrs: { start: "settled", depth: "12" } });
    await mountComponent(rain, { attrs: { drip: "off", puddles: "off", beads: "off" } });
    await settle(140, 240, { x: 5, y: 100 });
    const stage = station();
    stage.calm = true;
    stage.step(1 / 60);
    const rest = topRest(250);
    expect(stage.ground!.snow.depth[rest]).toBeGreaterThan(4);
    await snowing.unmount();
    stage.step(1 / 60);
    expect(stage.presence.snow).toBe(0);
    expect(stage.ground!.snow.depth.every((depth) => depth === 0)).toBe(true);
    expect(pixel(250, 196)[3]).toBe(0);
  });
});

describe("snow and the page's own layers", () => {
  it("keeps body text bare and settles on a heading", async () => {
    document.body.innerHTML = `
      <h1 style="margin: 120px 0 0 40px; font-size: 120px; line-height: 1; font-weight: 900; color: #111">TEMPO</h1>
      <p style="margin: 80px 0 0 40px; font-size: 16px; font-weight: 900; color: #111">TTTTTTTTTTTTTTTTTTTTTTTT</p>`;
    await document.fonts.ready;
    await mountComponent(snow, { attrs: { start: "settled", depth: "20", amount: "100" } });
    const heading = document.querySelector("h1")!.getBoundingClientRect();
    await settle(heading.left + 120 * 0.3, heading.top + heading.height * 0.3, { x: 5, y: 60 });
    const stage = station();
    stage.calm = true;
    stage.step(1 / 60);
    const { relief, snow: pack } = stage.ground!;
    const text = document.querySelector("p")!.getBoundingClientRect();
    let onHeading = 0;
    for (let rest = 0; rest < relief.count; rest++) {
      const lying = pack.depth[rest]!;
      if (relief.y(rest) >= text.top - 2) expect(lying).toBe(0);
      else onHeading = Math.max(onHeading, lying);
    }
    expect(onHeading).toBeGreaterThan(4);
  });

  it("keeps body text bare right under a heading set with tight leading", async () => {
    // A large word's font box reaches well below its glyphs; with a line height under 1, it
    // reaches into the line of text that follows.
    document.body.innerHTML = `
      <h1 style="margin: 120px 0 0 40px; font-size: 104px; line-height: 0.98; font-weight: 700; color: #111">Tall icicles.</h1>
      <p style="margin: 22px 0 0 40px; width: 700px; font-size: 17px; line-height: 1.6; color: #111">Snow lies on the top of every box and border, overhangs the ends a little and falls off in clumps.</p>`;
    await document.fonts.ready;
    await mountComponent(snow, { attrs: { start: "settled", depth: "26", amount: "100" } });
    const heading = document.querySelector("h1")!.getBoundingClientRect();
    await settle(heading.left + 104 * 0.3, heading.top + heading.height * 0.3, { x: 5, y: 60 });
    const stage = station();
    stage.calm = true;
    stage.step(1 / 60);
    const { relief, snow: pack } = stage.ground!;
    const text = document.querySelector("p")!.getBoundingClientRect();
    let checked = 0;
    for (let rest = 0; rest < relief.count; rest++) {
      if (relief.y(rest) < text.top || relief.y(rest) > text.bottom) continue;
      checked++;
      expect(relief.font[rest]).toBe(17);
      expect(pack.depth[rest]).toBe(0);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("lies on the page without making it longer, and never draws over a sticky header", async () => {
    document.body.innerHTML = `
      <header style="position: sticky; top: 0; height: 60px; background: #223"></header>
      <div style="height: 3000px">
        <div style="margin: 300px 0 0 100px; width: 300px; height: 80px; background: #111"></div>
      </div>`;
    const height = document.documentElement.scrollHeight;
    await mountComponent(snow, { attrs: { start: "settled", depth: "14" } });
    await settle(140, 400, { x: 5, y: 200 });
    const stage = station();
    stage.calm = true;
    // The box scrolls up until its top, and the snow on it, is under the header.
    scrollTo(0, 320);
    stage.step(1 / 60);
    const rest = topRest(250);
    expect(stage.ground!.snow.depth[rest]).toBeGreaterThan(4);
    const top = stage.ground!.relief.y(rest);
    expect(top - scrollY).toBeLessThan(60);
    expect(pixel(250, top - 3)[3]).toBe(0);
    // Further up the page it shows again.
    scrollTo(0, 100);
    stage.step(1 / 60);
    expect(pixel(250, top - 3)[3]).toBeGreaterThan(200);
    // In the top layer the canvas lies on the page and scrolls with it.
    expect(stage.canvas.matches(":popover-open")).toBe(true);
    expect(getComputedStyle(stage.canvas).position).toBe("absolute");
    for (const y of [0, 1500, 99999]) {
      scrollTo(0, y);
      stage.step(1 / 60);
      const box = stage.canvas.getBoundingClientRect();
      expect(box.top).toBeLessThanOrEqual(0);
      expect(box.bottom).toBeGreaterThanOrEqual(innerHeight);
      expect(document.documentElement.scrollHeight).toBe(height);
    }
  });
});

describe("a color of its own", () => {
  it("tints the snow with the page's color, read as the browser reads it", async () => {
    document.body.innerHTML = `<div style="position: absolute; left: 100px; top: 200px; width: 300px; height: 80px; background: #111"></div>`;
    document.documentElement.style.setProperty("--snow", "hsl(330 100% 74%)");
    const view = await mountComponent(snow, {
      attrs: { start: "settled", depth: "14", color: "var(--snow)" },
    });
    await settle(140, 240, { x: 5, y: 100 });
    const stage = station();
    stage.calm = true;
    stage.step(1 / 60);
    const rest = topRest(250);
    const depth = stage.ground!.snow.depth[rest]!;
    expect(depth).toBeGreaterThan(4);
    // Near the top of the cap, above the shade at its foot: pink, not white.
    const [red, green, blue, alpha] = pixel(250, 200 - depth + 1.5);
    expect(alpha).toBeGreaterThan(200);
    expect(red!).toBeGreaterThan(green! + 40);
    expect(red!).toBeGreaterThan(blue!);

    // Without a color it is white again.
    await view.setAttribute("color", "");
    stage.step(1 / 60);
    const plain = pixel(250, 200 - depth + 1.5);
    expect(Math.min(plain[0]!, plain[1]!, plain[2]!)).toBeGreaterThan(220);
    document.documentElement.style.removeProperty("--snow");
  });

  it("tints the rain, and leaves a storm's dusk its own color", async () => {
    document.body.innerHTML = `<div style="position: absolute; left: 100px; top: 100px; width: 80px; height: 80px; background: #111"></div>`;
    await mountComponent(rain, {
      attrs: { storm: "", color: "rgb(40 170 160)", drip: "off", beads: "off" },
    });
    await settle(140, 140);
    const stage = station();
    stage.step(1 / 60);
    for (let frame = 0; frame < 30; frame++) stage.step(1 / 60);
    expect(stage.systems.rain.drops.length).toBeGreaterThan(0);
    stage.calm = true;
    stage.step(1 / 60);
    // The dusk over the open background is the storm's own deep blue, not the rain's green.
    const [red, green, blue, alpha] = pixel(400, 300);
    expect(alpha).toBeGreaterThan(20);
    expect(blue!).toBeGreaterThan(green!);
    expect(green!).toBeGreaterThanOrEqual(red!);
  });
});
