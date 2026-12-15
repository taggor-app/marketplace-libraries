import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import iconButton from "../../../pieces/icon-button/src/index";
import toastStack from "../src/index";

beforeAll(() => registerChildren(button, iconButton));
afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

const saved = { kind: "success" as const, heading: "Saved", text: "All good." };
const low = { kind: "warning" as const, heading: "Low space" };
type View = Awaited<ReturnType<typeof mountComponent<typeof toastStack>>>;
const live = (view: View) => view.queryAll("li.slot:not(.out)");
const titles = (view: View) => live(view).map((slot) => slot.querySelector(".title")?.textContent);
const closeOf = (slot: Element) => child(slot, "nd-icon-button").shadowRoot.querySelector("button");

describe("nd-toast-stack", () => {
  it("is a named region with a polite live list, empty until something is raised", async () => {
    const view = await mountComponent(toastStack);
    expect(view.query("section").getAttribute("aria-label")).toBe("Notifications");
    expect(view.query("ol").getAttribute("aria-live")).toBe("polite");
    expect(live(view)).toHaveLength(0);
    expect(view.queryAll(".empty")).toHaveLength(0);
    expect(view.queryAll("nd-button")).toHaveLength(0);
  });

  it("floats in the top layer, at the bottom end of the screen by default", async () => {
    const view = await mountComponent(toastStack);
    expect(view.query("section").getAttribute("popover")).toBe("manual");
    const root = view.query(".root");
    expect(root.classList.contains("at-bottom")).toBe(true);
    expect(root.classList.contains("to-end")).toBe(true);
  });

  it("goes where the page asks", async () => {
    const view = await mountComponent(toastStack, { attrs: { position: "top-center" } });
    const root = view.query(".root");
    expect(root.classList.contains("at-top")).toBe(true);
    expect(root.classList.contains("to-center")).toBe(true);
  });

  it("raises each toast the page shows, in front of the older ones", async () => {
    const view = await mountComponent(toastStack, {
      attrs: { duration: "0" },
    });
    await view.call("show", saved);
    await view.call("show", low);
    expect(titles(view)).toEqual(["Low space", "Saved"]);
    // The page knows what it showed: only what the visitor or the time does is an event.
    expect(view.events).toHaveLength(0);
    expect(live(view)[0]?.classList.contains("front")).toBe(true);
  });

  it("raises the same words as often as the page shows them", async () => {
    const view = await mountComponent(toastStack, { attrs: { duration: "0" } });
    await view.call("show", saved);
    await view.call("show", saved);
    expect(titles(view)).toEqual(["Saved", "Saved"]);
  });

  it("refuses a toast without a heading, and raises nothing", async () => {
    const view = await mountComponent(toastStack, { attrs: { duration: "0" } });
    const result = await view.call("show", { kind: "info" } as unknown as typeof saved);
    expect(result).toMatchObject({ ok: false, error: "invalid-args" });
    expect(live(view)).toHaveLength(0);
  });

  it("dismisses a toast with its named close control, and emits dismiss", async () => {
    const view = await mountComponent(toastStack, {
      attrs: { duration: "0" },
    });
    await view.call("show", saved);
    const close = closeOf(live(view)[0] as Element);
    expect(close?.getAttribute("aria-label")).toBe("Dismiss: Saved");
    await view.act(() => close?.click());
    expect(live(view)).toHaveLength(0);
    expect(view.expectEvent("dismiss")).toEqual({ kind: "success", reason: "close" });
  });

  it("dismisses the front toast with Escape", async () => {
    const view = await mountComponent(toastStack, {
      attrs: { duration: "0" },
    });
    await view.call("show", saved);
    await view.act(() =>
      view
        .query("section")
        .dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        ),
    );
    expect(live(view)).toHaveLength(0);
  });

  it("lets a toast go when its time is up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await mountComponent(toastStack, {
      attrs: { duration: "1000" },
    });
    await view.call("show", saved);
    expect(live(view)).toHaveLength(1);
    await view.act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(live(view)).toHaveLength(0);
    expect(view.expectEvent("dismiss")).toEqual({ kind: "success", reason: "timeout" });
  });

  it("keeps at most `max` toasts: the oldest leaves when another comes", async () => {
    const view = await mountComponent(toastStack, {
      attrs: { duration: "0", max: "1" },
    });
    await view.call("show", saved);
    await view.call("show", low);
    expect(titles(view)).toEqual(["Low space"]);
    expect(view.expectEvent("dismiss")).toEqual({ kind: "success", reason: "overflow" });
  });
});
