/**
 * The stage against a real browser: colors read the way the browser reads them, the canvas laid
 * on the page so it scrolls with it, and nothing left behind when the last cat has gone.
 */
import { afterEach, describe, expect, it } from "vitest";

import { hexOf } from "../shared/core/color";
import { seeded } from "../shared/core/random";
import { lifted } from "../shared/theater/layer";
import { STEP } from "../shared/theater/scene";
import { Theater } from "../shared/theater/theater";
import { readTint } from "../shared/theater/tint";
import { EMPTY, walled, type World } from "../shared/world/world";

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute("style");
  scrollTo(0, 0);
});

const hostIn = (parent: Element = document.body) => {
  const host = document.createElement("div");
  parent.append(host);
  return host.attachShadow({ mode: "open" });
};

const floor = { world: () => walled(EMPTY, { left: 0, right: innerWidth, bottom: innerHeight }) };

describe("a color as the page wrote it", () => {
  const hex = (root: ShadowRoot, value: string | undefined) => {
    const color = readTint(root, value);
    return color === undefined ? undefined : hexOf(color);
  };

  it("reads every way of writing a color the browser knows", () => {
    const root = hostIn();
    expect(hex(root, "#2563eb")).toBe("#2563eb");
    expect(hex(root, "  #2563EB ")).toBe("#2563eb");
    expect(hex(root, "rgb(37 99 235)")).toBe("#2563eb");
    expect(hex(root, "teal")).toBe("#008080");
    expect(hex(root, "hsl(0 100% 50%)")).toBe("#ff0000");
    expect(hex(root, "rgb(0 128 0 / 50%)")).toBe("#008000");
    // Spaces the parser does not know come back painted: close to the same color.
    const purple = readTint(root, "oklch(0.62 0.2 300)");
    expect(purple).toBeDefined();
    expect(purple?.[2]).toBeGreaterThan(purple?.[1] ?? 255);
    expect(purple?.[0]).toBeGreaterThan(purple?.[1] ?? 255);
    const mixed = readTint(root, "color-mix(in srgb, red, blue)");
    expect(mixed?.[0]).toBeGreaterThan(100);
    expect(mixed?.[2]).toBeGreaterThan(100);
    expect(mixed?.[1]).toBeLessThan(20);
  });

  it("finds a custom property where the component sits: on the page, or on an ancestor", () => {
    document.documentElement.style.setProperty("--brand", "#16a34a");
    const section = document.createElement("section");
    section.style.setProperty("--brand", "rgb(225, 29, 72)");
    section.style.color = "#123456";
    document.body.append(section);
    expect(hex(hostIn(), "var(--brand)")).toBe("#16a34a");
    expect(hex(hostIn(section), "var(--brand)")).toBe("#e11d48");
    expect(hex(hostIn(section), "var(--nothing, #fde68a)")).toBe("#fde68a");
    expect(hex(hostIn(section), "currentColor")).toBe("#123456");
  });

  it("is no color when it is left out, mistyped, never set, or see-through", () => {
    const root = hostIn();
    expect(readTint(root, undefined)).toBeUndefined();
    expect(readTint(root, "")).toBeUndefined();
    expect(readTint(root, "   ")).toBeUndefined();
    expect(readTint(root, "bleu")).toBeUndefined();
    expect(readTint(root, "#12")).toBeUndefined();
    expect(readTint(root, "var(--nothing)")).toBeUndefined();
    expect(readTint(root, "transparent")).toBeUndefined();
    expect(readTint(root, "rgb(1 2 3 / 0)")).toBeUndefined();
  });

  it("leaves nothing behind in the component, and nothing on the page", () => {
    const root = hostIn();
    const before = document.body.innerHTML;
    readTint(root, "var(--brand, teal)");
    readTint(root, "nonsense");
    expect(root.childNodes).toHaveLength(0);
    expect(document.body.innerHTML).toBe(before);
  });

  it("is read again by every component when the page is", () => {
    let world: World = walled(EMPTY, { left: 0, right: 800, bottom: 600 });
    const theater = new Theater({ source: { world: () => world }, random: seeded(1) });
    let read = 0;
    const cast = theater.join({ root: hostIn(), refresh: () => read++ });
    theater.step(STEP);
    expect(read).toBe(1);
    theater.step(STEP);
    theater.step(STEP);
    expect(read).toBe(1);
    // The page changed (a theme switched, say): a new reading of it.
    world = walled(EMPTY, { left: 0, right: 800, bottom: 600 });
    theater.step(STEP);
    expect(read).toBe(2);
    cast.leave();
  });
});

describe("the canvas on a page that scrolls", () => {
  const tallPage = (height = 4000) => {
    const filler = document.createElement("div");
    filler.style.height = `${height}px`;
    document.body.style.margin = "0";
    document.body.append(filler);
    return filler;
  };

  it("lies on the page: scrolled without a frame drawn, it moves with the content", () => {
    tallPage();
    const theater = new Theater({ source: floor, random: seeded(1) });
    const cast = theater.join({ root: hostIn() });
    theater.step(STEP);
    expect(lifted(theater.canvas)).toBe(true);
    expect(theater.canvas.getBoundingClientRect().top).toBe(0);
    // The page scrolls 300px before the next frame: the canvas went with it, cats and all.
    scrollTo(0, 300);
    expect(theater.canvas.getBoundingClientRect().top).toBe(-300);
    // The next frame lays it over the screen again.
    theater.step(STEP);
    expect(theater.canvas.getBoundingClientRect().top).toBe(0);
    expect(theater.canvas.getBoundingClientRect().left).toBe(0);
    cast.leave();
  });

  it("draws a cat where it is on the page, wherever the page is scrolled to", () => {
    tallPage();
    scrollTo(0, 1200);
    const theater = new Theater({
      source: { world: () => walled(EMPTY, { left: 0, right: innerWidth, bottom: 1500 }) },
      random: seeded(1),
    });
    const cast = theater.join({ root: hostIn() });
    const cat = cast.addCat({ x: 100, y: 1300 });
    theater.scene.calm = true;
    for (let t = 0; t < 1.5; t += STEP * 2) theater.step(STEP * 2);
    expect(cat.walker.mode).toBe("ground");
    const pen = theater.canvas.getContext("2d");
    const rect = theater.canvas.getBoundingClientRect();
    const ratio = theater.canvas.width / rect.width;
    const { middle } = cat.walker.rig;
    // On the screen the cat is at its page place less the scroll; on the canvas, the same.
    const x = Math.round((middle.x - scrollX - rect.left) * ratio);
    const y = Math.round((middle.y - scrollY - rect.top) * ratio);
    expect(pen?.getImageData(x, y, 1, 1).data[3]).toBeGreaterThan(0);
    expect(pen?.getImageData(5, 5, 1, 1).data[3]).toBe(0);
    cast.leave();
  });

  it("never makes the page longer or wider than it is, at its very end either", () => {
    tallPage(3000);
    const page = document.documentElement;
    const theater = new Theater({ source: floor, random: seeded(1) });
    const cast = theater.join({ root: hostIn() });
    const end = () => {
      scrollTo(0, 1e6);
      return scrollY;
    };
    const most = end();
    for (let frame = 0; frame < 5; frame++) {
      theater.step(STEP);
      expect(end()).toBe(most);
      expect(page.scrollWidth).toBeLessThanOrEqual(innerWidth);
    }
    const rect = theater.canvas.getBoundingClientRect();
    expect(rect.bottom).toBeLessThanOrEqual(innerHeight);
    expect(rect.bottom).toBeGreaterThan(innerHeight - 3);
    cast.leave();
    expect(end()).toBe(most);
  });

  it("lets the page shrink under it: it does not hold the visitor past the new end", () => {
    const filler = tallPage(3000);
    const theater = new Theater({ source: floor, random: seeded(1) });
    const cast = theater.join({ root: hostIn() });
    scrollTo(0, 1e6);
    theater.step(STEP);
    expect(scrollY).toBeGreaterThan(2000);
    // Content collapses while the visitor is at the bottom of the page.
    filler.style.height = "1000px";
    theater.step(STEP);
    theater.step(STEP);
    scrollTo(0, 1e6);
    expect(scrollY).toBeLessThanOrEqual(1000 - innerHeight + 1);
    theater.step(STEP);
    const rect = theater.canvas.getBoundingClientRect();
    expect(rect.top).toBeGreaterThanOrEqual(-2);
    expect(rect.bottom).toBeLessThanOrEqual(innerHeight);
    cast.leave();
  });

  it("on a page too short to scroll, covers the screen and adds no scrollbar", () => {
    document.body.style.margin = "0";
    const theater = new Theater({ source: floor, random: seeded(1) });
    const cast = theater.join({ root: hostIn() });
    theater.step(STEP);
    theater.step(STEP);
    const page = document.documentElement;
    expect(page.scrollHeight).toBeLessThanOrEqual(innerHeight);
    expect(page.scrollWidth).toBeLessThanOrEqual(innerWidth);
    const rect = theater.canvas.getBoundingClientRect();
    expect(innerHeight - rect.height).toBeLessThanOrEqual(1);
    expect(innerWidth - rect.width).toBeLessThanOrEqual(1);
    cast.leave();
  });
});

describe("the last cat leaving", () => {
  it("sent off, it runs out and the stage closes behind it: no canvas, no handle, no hint", async () => {
    const root = hostIn();
    const theater = new Theater({ source: floor, random: seeded(1) });
    const cast = theater.join({ root });
    cast.addCat({ x: 100, y: 0 });
    for (let t = 0; t < 1; t += STEP * 2) theater.step(STEP * 2);
    expect(root.querySelector(".wc-stage")).not.toBeNull();
    let gone = 0;
    cast.retire(() => gone++);
    theater.step(STEP);
    expect(theater.scene.cats).toHaveLength(1);
    expect(gone).toBe(0);
    for (let t = 0; t < 5; t += STEP * 2) theater.step(STEP * 2);
    expect(gone).toBe(1);
    expect(theater.scene.cats).toHaveLength(0);
    expect(root.childNodes).toHaveLength(0);
    expect(theater.canvas.isConnected).toBe(false);
    // Its own loop has stopped: nothing is stepped or drawn any more.
    const time = theater.scene.time;
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(theater.scene.time).toBe(time);
    // And a press on the page is the page's alone again.
    const press = new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      clientX: 50,
      clientY: 50,
    });
    document.body.dispatchEvent(press);
    expect(theater.scene.holding).toBe(false);
    // Leaving again, or being called back, changes nothing.
    cast.leave();
    expect(cast.recall()).toBe(false);
    expect(gone).toBe(1);
  });

  it("with another component still on stage, the stage stays and moves in with it", () => {
    const first = hostIn();
    const second = hostIn();
    const theater = new Theater({ source: floor, random: seeded(1) });
    const leaving = theater.join({ root: first });
    const staying = theater.join({ root: second });
    leaving.addCat({ x: 100, y: 0 });
    const other = staying.addCat({ x: 300, y: 0 });
    for (let t = 0; t < 1; t += STEP * 2) theater.step(STEP * 2);
    expect(theater.canvas.getRootNode()).toBe(first);
    leaving.retire();
    for (let t = 0; t < 5; t += STEP * 2) theater.step(STEP * 2);
    expect(theater.scene.cats).toEqual([other]);
    expect(theater.canvas.getRootNode()).toBe(second);
    expect(lifted(theater.canvas)).toBe(true);
    staying.leave();
  });
});
