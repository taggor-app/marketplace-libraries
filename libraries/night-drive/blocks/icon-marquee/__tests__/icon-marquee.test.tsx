import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import { reduceMotion } from "#test/motion";
import iconButton from "../../../pieces/icon-button/src/index";
import iconMarquee from "../src/index";

beforeAll(() => registerChildren(iconButton));
afterEach(cleanup);

const items = [
  { label: "Fast delivery", icon: "bolt" as const },
  { label: "Safe checkout", icon: "shield" as const },
];
const pause = (root: ShadowRoot) =>
  child(root, "nd-icon-button").shadowRoot.querySelector("button");

describe("nd-icon-marquee", () => {
  it("is a named group that reads each pill once, whatever the loop repeats", async () => {
    const view = await mountComponent(iconMarquee, {
      attrs: { label: "Why us" },
      props: { items },
    });
    expect(view.query("[role=group]").getAttribute("aria-label")).toBe("Why us");
    const read = view
      .queryAll("li")
      .filter((pill) => pill.closest("[aria-hidden=true]") === null)
      .map((pill) => pill.textContent);
    expect(read).toEqual(["Fast delivery", "Safe checkout"]);
    expect(view.queryAll("li").length).toBeGreaterThan(2);
  });

  it("runs while on screen, and pauses and resumes with its button", async () => {
    const view = await mountComponent(iconMarquee, { props: { items } });
    expect(view.query(".root").classList.contains("run")).toBe(true);
    expect(pause(view.shadowRoot)?.getAttribute("aria-label")).toBe("Pause the movement");
    await view.act(() => pause(view.shadowRoot)?.click());
    expect(view.query(".root").classList.contains("run")).toBe(false);
    expect(pause(view.shadowRoot)?.getAttribute("aria-label")).toBe("Resume the movement");
    await view.act(() => pause(view.shadowRoot)?.click());
    expect(view.query(".root").classList.contains("run")).toBe(true);
  });

  it("stands still as one plain list when the visitor asks for less motion", async () => {
    reduceMotion();
    const view = await mountComponent(iconMarquee, {
      attrs: { label: "Why us" },
      props: { items },
    });
    expect(view.query(".root").classList.contains("still")).toBe(true);
    expect(view.query("ul").getAttribute("aria-label")).toBe("Why us");
    expect(view.queryAll("li")).toHaveLength(2);
    expect(view.queryAll("nd-icon-button")).toHaveLength(0);
  });

  it("hides the glyphs from screen readers", async () => {
    const view = await mountComponent(iconMarquee, { props: { items } });
    expect(view.query("li svg").getAttribute("aria-hidden")).toBe("true");
  });
});
