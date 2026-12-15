/**
 * The theater's controls and layers against a real browser: touch, the mouse, the top layer, and
 * the page reader noticing changes it cannot see from the document alone.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { seeded } from "../shared/core/random";
import { lifted } from "../shared/theater/layer";
import { STEP } from "../shared/theater/scene";
import { Theater } from "../shared/theater/theater";
import { pageSource } from "../shared/world/page";
import { EMPTY, walled } from "../shared/world/world";

afterEach(() => {
  document.body.replaceChildren();
});

const floor = { world: () => walled(EMPTY, { left: 0, right: innerWidth, bottom: innerHeight }) };

const stageWith = () => {
  const host = document.createElement("div");
  document.body.append(host);
  const theater = new Theater({ source: floor, random: seeded(1) });
  const cast = theater.join({ root: host.attachShadow({ mode: "open" }) });
  return { host, theater, cast };
};

const touchAt = (type: string, x: number, y: number, target: EventTarget) => {
  const touch = new Touch({ identifier: 7, target, clientX: x, clientY: y });
  const event = new TouchEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    touches: type === "touchend" ? [] : [touch],
    changedTouches: [touch],
  });
  target.dispatchEvent(event);
  return event;
};

describe("touch", () => {
  it("a finger on a cat picks it up without scrolling the page; elsewhere it scrolls", () => {
    const { theater, cast } = stageWith();
    const cat = cast.addCat({ x: 100, y: 0 });
    theater.scene.calm = true;
    for (let t = 0; t < 1; t += STEP * 2) theater.step(STEP * 2);
    const box = cat.box;
    const x = box.x + box.width / 2 - scrollX;
    const y = box.y + box.height / 2 - scrollY;
    const down = touchAt("touchstart", x, y, document.body);
    expect(down.defaultPrevented).toBe(true);
    expect(cat.walker.mode).toBe("held");
    const move = touchAt("touchmove", x + 40, y - 40, document.body);
    expect(move.defaultPrevented).toBe(true);
    touchAt("touchend", x + 40, y - 40, document.body);
    expect(theater.scene.holding).toBe(false);

    const away = touchAt("touchstart", 5, 5, document.body);
    expect(away.defaultPrevented).toBe(false);
    touchAt("touchend", 5, 5, document.body);
    cast.leave();
  });
});

describe("the top layer", () => {
  it("lifts the canvas back into the top layer after its host is moved in the page", async () => {
    const { host, theater, cast } = stageWith();
    cast.addCat({ x: 100, y: 0 });
    theater.step(STEP);
    expect(lifted(theater.canvas)).toBe(true);
    const elsewhere = document.createElement("section");
    document.body.append(elsewhere);
    elsewhere.append(host);
    expect(lifted(theater.canvas)).toBe(false);
    // The theater checks every 60 frames of its own loop: about a second, longer on a busy page.
    await vi.waitFor(() => expect(lifted(theater.canvas)).toBe(true), {
      timeout: 5000,
      interval: 50,
    });
    cast.leave();
  });
});

describe("the mouse", () => {
  it("a quick click on a cat pets it, without reaching the link under it", async () => {
    const { theater, cast } = stageWith();
    const cat = cast.addCat({ x: 100, y: 0 });
    // Lying still on its own (reduced motion), landed, so the mouse finds it.
    theater.scene.calm = true;
    for (let t = 0; t < 2; t += STEP * 2) theater.step(STEP * 2);
    expect(cat.walker.mode).toBe("ground");
    const link = document.createElement("a");
    link.href = "#under";
    document.body.append(link);
    let followed = false;
    link.addEventListener("click", () => (followed = true));
    const at = () => ({
      clientX: cat.box.x + cat.box.width / 2 - scrollX,
      clientY: cat.box.y + 4 - scrollY,
      pointerType: "mouse",
      button: 0,
    });
    document.dispatchEvent(new PointerEvent("pointermove", at()));
    await new Promise((resolve) => setTimeout(resolve, 200));
    document.dispatchEvent(new PointerEvent("pointermove", at()));
    theater.step(0);
    const handle = theater.canvas.parentNode?.querySelector<HTMLElement>(".wc-handle");
    if (handle === null || handle === undefined) throw new Error("no handle");
    expect(handle.style.display).toBe("block");
    handle.dispatchEvent(
      new PointerEvent("pointerdown", { ...at(), bubbles: true, composed: true }),
    );
    expect(theater.scene.holding).toBe(true);
    handle.dispatchEvent(new PointerEvent("pointerup", { ...at(), bubbles: true }));
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(followed).toBe(false);
    expect(cat.mind.activity).toBe("purr");
    expect(cat.bubble?.kind).toBe("heart");
    cast.leave();
  });
});

describe("the page reader", () => {
  it("reads the page again after a change inside a shadow root, and after a scroll inside the page", async () => {
    document.body.innerHTML = `
      <div id="host" style="position:absolute; left:20px; top:20px"></div>
      <div id="strip" style="position:absolute; left:20px; top:200px; width:100px; height:60px; overflow:hidden">
        <div style="display:flex; width:200px">
          <div style="flex:0 0 100px; height:60px; background:#e5243b"></div>
          <div style="flex:0 0 100px; height:60px"></div>
        </div>
      </div>
      <div style="height:1200px"></div>`;
    const root = document.querySelector("#host")?.attachShadow({ mode: "open" });
    const box = document.createElement("div");
    box.style.cssText = "width:100px; height:40px; background:#3a7bff";
    root?.append(box);
    const source = pageSource();
    let reads = 0;
    const stop = source.watch?.(() => reads++);
    const view = { x: scrollX, y: scrollY, width: innerWidth, height: innerHeight };
    expect(source.world(view).solidAt(60, 40)).toBe(true);

    box.style.display = "none";
    // Read again once the page is quiet: within a second, however busy the browser is.
    await vi.waitFor(() => expect(reads).toBeGreaterThan(0), { timeout: 3000, interval: 50 });
    expect(source.world(view).solidAt(60, 40)).toBe(false);

    const before = reads;
    expect(source.world(view).solidAt(60, 230)).toBe(true);
    const strip = document.querySelector<HTMLElement>("#strip");
    if (strip !== null) strip.scrollLeft = 100;
    await vi.waitFor(() => expect(reads).toBeGreaterThan(before), { timeout: 3000, interval: 50 });
    expect(source.world(view).solidAt(60, 230)).toBe(false);
    stop?.();
  });
});

describe("what a sticky header hides", () => {
  it("is not ground: text scrolled under an opaque sticky header is air, and ground again below it", () => {
    document.body.innerHTML = `
      <header style="position:sticky; top:0; height:80px; background:#111; z-index:1"></header>
      <h1 id="title" style="margin:0; padding-top:40px; font:700 64px/1 Arial; color:#fff; background:#000">Title</h1>
      <div style="height:3000px; background:#000"></div>`;
    document.body.style.margin = "0";
    document.body.style.background = "#000";
    const source = pageSource();
    const title = document.querySelector("#title")?.getBoundingClientRect();
    if (title === undefined) throw new Error("no title");
    // A point on the letters, in page pixels.
    const x = title.left + 20;
    let y = -1;
    const view = () => ({ x: scrollX, y: scrollY, width: innerWidth, height: innerHeight });
    const world = source.world(view());
    for (let probe = title.top + scrollY; probe < title.bottom + scrollY; probe++) {
      if (world.solidAt(x, probe)) {
        y = probe;
        break;
      }
    }
    expect(y).toBeGreaterThan(0);
    // Scrolled so the title sits under the header: hidden, so air.
    scrollTo(0, y - 40);
    expect(source.world(view()).solidAt(x, y)).toBe(false);
    // Scrolled back: seen again, so ground.
    scrollTo(0, 0);
    expect(source.world(view()).solidAt(x, y)).toBe(true);
  });
});
