import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import tiltCard from "../src/index";
import { tiltVars } from "../src/tilt";

afterEach(cleanup);

describe("nd-tilt-card", () => {
  it("is an article with a title, a text and a chip, its drawing hidden from screen readers", async () => {
    const view = await mountComponent(tiltCard, {
      attrs: { heading: "Lake cabin", text: "Three quiet days.", badge: "New" },
    });
    expect(view.query("article h3").textContent).toBe("Lake cabin");
    expect(view.query(".text").textContent).toBe("Three quiet days.");
    expect(view.query(".tag").textContent).toBe("New");
    expect(view.query(".art").getAttribute("aria-hidden")).toBe("true");
  });

  it("hides the chip for an empty text", async () => {
    const view = await mountComponent(tiltCard, { attrs: { badge: "" } });
    expect(view.queryAll(".tag")).toHaveLength(0);
  });

  it("becomes one link with `link`, and emits press when followed", async () => {
    const view = await mountComponent(tiltCard, { attrs: { link: "https://example.com/trip" } });
    const anchor = view.query("a.card");
    expect(anchor.getAttribute("href")).toBe("https://example.com/trip");
    expect(view.queryAll("article")).toHaveLength(0);
    expect(view.queryAll(".go")).toHaveLength(1);
    anchor.addEventListener("click", (event) => event.preventDefault());
    await view.act(() => anchor.click());
    expect(view.expectEvent("press")).toEqual({});
  });

  it("is one button without a link, named by its heading, and emits press", async () => {
    const view = await mountComponent(tiltCard, { attrs: { heading: "Lake cabin" } });
    expect(view.query("article h3").textContent).toBe("Lake cabin");
    const hit = view.query("button.hit");
    expect(hit.getAttribute("aria-label")).toBe("Lake cabin");
    await view.act(() => hit.click());
    expect(view.expectEvent("press")).toEqual({});
  });

  it("pushes in where a press lands, and springs back when it lets go", async () => {
    const view = await mountComponent(tiltCard, { attrs: { heading: "Lake cabin" } });
    const stage = view.query(".stage");
    await view.act(() => stage.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    expect(stage.classList.contains("pushed")).toBe(true);
    await view.act(() => stage.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })));
    expect(stage.classList.contains("pushed")).toBe(false);
  });

  it("dims the glare as asked", async () => {
    const view = await mountComponent(tiltCard, { attrs: { heading: "Lake cabin", glare: "0" } });
    expect(view.query(".root").style.getPropertyValue("--glare")).toBe("0");
  });

  it("reads its pose from the variables the tilt writes", async () => {
    const view = await mountComponent(tiltCard);
    const css = Array.from(view.shadowRoot.adoptedStyleSheets, (sheet) =>
      Array.from(sheet.cssRules, (rule) => rule.cssText).join("\n"),
    ).join("\n");
    for (const [name] of tiltVars({ rx: 0, ry: 0, px: 0, py: 0, mx: 0, my: 0 })) {
      expect(css).toContain(`var(${name}`);
    }
  });

  it("changes the drawing with `art`", async () => {
    const view = await mountComponent(tiltCard, { attrs: { art: "peaks" } });
    const before = view.query(".art svg").innerHTML;
    await view.setAttribute("art", "waves");
    expect(view.query(".art svg").innerHTML).not.toBe(before);
  });

  it("shows the page's image in place of the drawing, named by `alt`", async () => {
    const view = await mountComponent(tiltCard, {
      attrs: { image: "https://example.com/lake.jpg", alt: "A lake at dawn" },
    });
    const picture = view.query("img");
    expect(picture.getAttribute("src")).toBe("https://example.com/lake.jpg");
    expect(picture.getAttribute("alt")).toBe("A lake at dawn");
    expect(view.queryAll(".art svg")).toHaveLength(0);
  });

  it("keeps the built-in drawing without an image", async () => {
    const view = await mountComponent(tiltCard, { attrs: { art: "waves" } });
    expect(view.queryAll("img")).toHaveLength(0);
    expect(view.queryAll(".art svg")).toHaveLength(1);
  });
});
