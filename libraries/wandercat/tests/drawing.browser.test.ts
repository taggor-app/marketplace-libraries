/** Drawing on a real canvas: every coat and toy shows, and the theater draws where cats are. */
import { afterEach, describe, expect, it } from "vitest";

import { carry, newWalker, STANDING, stepWalker, STILL } from "../shared/body/body";
import { catBody } from "../shared/cat/cat";
import { COATS } from "../shared/cat/coats";
import { drawCat } from "../shared/cat/figure";
import { newCatMind } from "../shared/cat/mind";
import { catPoseOf } from "../shared/cat/pose";
import { seeded } from "../shared/core/random";
import { STEP } from "../shared/theater/scene";
import { stageOf, Theater } from "../shared/theater/theater";
import { TOYS } from "../shared/toys/kinds";
import { newToy } from "../shared/toys/toy";
import { EMPTY, walled } from "../shared/world/world";

afterEach(() => {
  document.body.replaceChildren();
});

/** Draws into a small canvas and gives back its pixels. */
const paint = (draw: (pen: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = 80;
  canvas.height = 80;
  const pen = canvas.getContext("2d");
  if (pen === null) throw new Error("no canvas");
  pen.translate(40, 40);
  draw(pen);
  return pen.getImageData(0, 0, 80, 80).data;
};

const covered = (pixels: Uint8ClampedArray) => {
  let count = 0;
  for (let at = 3; at < pixels.length; at += 4) if ((pixels[at] ?? 0) > 0) count++;
  return count;
};

const body = catBody(1);

/** A cat of that coat standing on a floor, drawn with its middle at the canvas's. */
const drawCoat = (coat: (typeof COATS)[number]) => {
  const floor = walled(EMPTY, { left: -500, right: 500, bottom: 100 });
  const walker = newWalker(0, 100 - body.height, body);
  const mind = newCatMind();
  for (let t = 0; t < 1; t += STEP) {
    carry(walker, STANDING, STEP);
    stepWalker(walker, STILL, floor, body, STEP);
  }
  const pose = catPoseOf({ key: "c", walker, mind, time: 1 });
  const { hip, chest } = walker.rig;
  return paint((pen) => {
    pen.translate(-(hip.x + chest.x) / 2, -hip.y);
    drawCat(pen, walker, body, coat, pose);
  });
};

describe("cats and toys on a canvas", () => {
  it.each(COATS.map((coat) => [coat.name, coat] as const))(
    "a %s cat draws a figure of about its body's size",
    (_name, coat) => {
      const area = covered(drawCoat(coat));
      expect(area).toBeGreaterThan(body.width * body.height * 0.6);
      expect(area).toBeLessThan(80 * 80 * 0.5);
    },
  );

  it("draws each coat differently", () => {
    const prints = COATS.map((coat) => Array.from(drawCoat(coat)).join());
    expect(new Set(prints).size).toBe(COATS.length);
  });

  it.each(TOYS.map((kind) => [kind.name, kind] as const))("a %s draws", (_name, kind) => {
    const toy = newToy("t", kind, "c", 0, 0);
    expect(covered(paint((pen) => kind.draw(pen, toy)))).toBeGreaterThan(40);
  });
});

describe("the theater on a real page", () => {
  it("draws its cat where it stands on the screen, and clears the rest", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const theater = new Theater({
      source: {
        world: (view) => walled(EMPTY, { left: 0, right: view.width, bottom: view.height }),
      },
      random: seeded(1),
    });
    const cast = theater.join({ root: host.attachShadow({ mode: "open" }) });
    const cat = cast.addCat({ x: 100, y: 0 });
    theater.scene.calm = true;
    for (let t = 0; t < 1.5; t += STEP * 2) theater.step(STEP * 2);
    expect(cat.walker.mode).toBe("ground");
    const pen = theater.canvas.getContext("2d");
    const ratio = theater.canvas.width / innerWidth;
    const { middle } = cat.walker.rig;
    const x = Math.round(middle.x * ratio);
    const y = Math.round((middle.y - scrollY) * ratio);
    expect(pen?.getImageData(x, y, 1, 1).data[3]).toBeGreaterThan(0);
    expect(pen?.getImageData(5, 5, 1, 1).data[3]).toBe(0);
    cast.leave();
    expect(theater.canvas.isConnected).toBe(false);
  });

  it("hides what passes under an opaque layer stuck to the screen, such as a sticky header", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const theater = new Theater({
      source: {
        world: (view) => walled(EMPTY, { left: 0, right: view.width, bottom: view.height }),
        covers: () => [{ x: 0, y: innerHeight - 200, width: innerWidth, height: 200 }],
      },
      random: seeded(1),
    });
    const cast = theater.join({ root: host.attachShadow({ mode: "open" }) });
    const cat = cast.addCat({ x: 100, y: 0 });
    theater.scene.calm = true;
    for (let t = 0; t < 1.5; t += STEP * 2) theater.step(STEP * 2);
    expect(cat.walker.mode).toBe("ground");
    const pen = theater.canvas.getContext("2d");
    const ratio = theater.canvas.width / innerWidth;
    const { middle } = cat.walker.rig;
    const at = pen?.getImageData(
      Math.round(middle.x * ratio),
      Math.round((middle.y - scrollY) * ratio),
      1,
      1,
    ).data[3];
    expect(at).toBe(0);
    cast.leave();
  });

  it("keeps the cats below a header stuck across the top of the screen, not below a side panel", () => {
    const view = { x: 0, y: 500, width: 1200, height: 800 };
    expect(stageOf(view, [])).toEqual(view);
    expect(stageOf(view, [{ x: 0, y: 0, width: 1200, height: 64 }])).toEqual({
      x: 0,
      y: 564,
      width: 1200,
      height: 736,
    });
    // A narrow box in a corner, or one lower down, is no header.
    expect(stageOf(view, [{ x: 900, y: 0, width: 300, height: 64 }])).toEqual(view);
    expect(stageOf(view, [{ x: 0, y: 700, width: 1200, height: 100 }])).toEqual(view);
    // A layer taller than a header leaves the cats most of the screen still.
    expect(stageOf(view, [{ x: 0, y: 0, width: 1200, height: 700 }]).height).toBe(480);
  });

  it("draws over the whole screen even inside a transformed ancestor", () => {
    const card = document.createElement("div");
    card.style.cssText = "transform: translateX(300px) scale(0.5); width: 200px; height: 200px";
    const host = document.createElement("div");
    card.append(host);
    document.body.append(card);
    const theater = new Theater({ source: { world: () => EMPTY }, random: seeded(1) });
    const cast = theater.join({ root: host.attachShadow({ mode: "open" }) });
    theater.step(STEP);
    const rect = theater.canvas.getBoundingClientRect();
    expect(rect.left).toBe(0);
    expect(rect.top).toBe(0);
    // All of the screen but, at most, the last pixel of it (it stays inside the page's extent).
    expect(innerWidth - rect.width).toBeLessThanOrEqual(1);
    expect(innerHeight - rect.height).toBeLessThanOrEqual(1);
    expect(rect.width).toBeGreaterThan(200);
    cast.leave();
  });

  it("homes its canvas in a component that is shown, not one inside a hidden element", () => {
    const hidden = document.createElement("div");
    hidden.style.display = "none";
    const hiddenHost = document.createElement("div");
    hidden.append(hiddenHost);
    const shownHost = document.createElement("div");
    document.body.append(hidden, shownHost);
    const theater = new Theater({ source: { world: () => EMPTY }, random: seeded(1) });
    const a = theater.join({ root: hiddenHost.attachShadow({ mode: "open" }) });
    const b = theater.join({ root: shownHost.attachShadow({ mode: "open" }) });
    expect(theater.canvas.getRootNode()).toBe(shownHost.shadowRoot);
    expect(theater.canvas.getBoundingClientRect().width).toBeGreaterThan(0);
    b.leave();
    a.leave();
  });
});
