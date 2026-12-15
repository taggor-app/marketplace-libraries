import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import auroraHeadline from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(button));
afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

const control = (root: ShadowRoot, index: number) =>
  child(root, "nd-button", index).shadowRoot.querySelector<HTMLElement>("button, a");

describe("nd-aurora-headline", () => {
  it("reads as one sentence with every word, once, and hides the moving words", async () => {
    const view = await mountComponent(auroraHeadline, {
      attrs: { lead: "Coffee that tastes" },
      props: { words: ["brighter", "bolder"] },
    });
    expect(view.query("h2 .nd-sr").textContent).toBe("Coffee that tastes brighter, bolder");
    expect(view.query(".slot").getAttribute("aria-hidden")).toBe("true");
    expect(view.queryAll(".word").map((word) => word.className)).toEqual(["word in", "word"]);
  });

  it("rotates to the next word after the interval", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await mountComponent(auroraHeadline, {
      attrs: { interval: "1200" },
      props: { words: ["one", "two"] },
    });
    await view.act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(view.queryAll(".word").map((word) => word.className)).toEqual(["word out", "word in"]);
  });

  it("draws no button until the page names one; with two, a solid and an outline", async () => {
    const empty = await mountComponent(auroraHeadline);
    expect(empty.queryAll("nd-button")).toHaveLength(0);
    const view = await mountComponent(auroraHeadline, {
      props: previewProps("nd-aurora-headline"),
    });
    expect(view.queryAll("nd-button")).toHaveLength(2);
    expect(control(view.shadowRoot, 0)?.className).toBe("btn");
    expect(control(view.shadowRoot, 1)?.className).toBe("btn outline");
  });

  it("emits press with the button that was pressed", async () => {
    const view = await mountComponent(auroraHeadline, {
      props: previewProps("nd-aurora-headline"),
    });
    await view.act(() => control(view.shadowRoot, 1)?.click());
    expect(view.expectEvent("press")).toEqual({ button: "secondary" });
    await view.act(() => control(view.shadowRoot, 0)?.click());
    expect(view.expectEvent("press")).toEqual({ button: "primary" });
  });

  it("makes a button a link, and draws only the buttons the page names", async () => {
    const view = await mountComponent(auroraHeadline, {
      attrs: { primary: "Start", "primary-link": "https://example.com/start" },
    });
    expect(view.queryAll("nd-button")).toHaveLength(1);
    expect(control(view.shadowRoot, 0)?.getAttribute("href")).toBe("https://example.com/start");
  });

  it("hides the supporting line for an empty text, and the buttons row with no button", async () => {
    const view = await mountComponent(auroraHeadline, {
      attrs: { text: "", primary: "", secondary: "" },
    });
    expect(view.queryAll(".text")).toHaveLength(0);
    expect(view.queryAll(".actions")).toHaveLength(0);
  });

  it("aligns to the start on request", async () => {
    const view = await mountComponent(auroraHeadline, { attrs: { align: "start" } });
    expect(view.query(".root").classList.contains("a-start")).toBe(true);
  });
});
