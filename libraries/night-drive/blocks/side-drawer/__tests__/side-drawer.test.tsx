import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import iconButton from "../../../pieces/icon-button/src/index";
import sideDrawer from "../src/index";

beforeAll(() => registerChildren(button, iconButton));
afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

type View = Awaited<ReturnType<typeof mountComponent<typeof sideDrawer>>>;
const sheet = (view: View) => view.query("dialog") as HTMLDialogElement;
const press = (view: View, tag: string) =>
  child(view.shadowRoot, tag).shadowRoot.querySelector("button")?.click();
/** A drawer the page opened. */
const opened = async () => {
  const view = await mountComponent(sideDrawer);
  await view.call("open");
  return view;
};
/** Lets the panel finish sliding out. */
const slideOut = (view: View) => view.act(() => vi.advanceTimersByTime(400));

describe("nd-side-drawer", () => {
  it("stays closed until the page opens it, named by its heading", async () => {
    const view = await mountComponent(sideDrawer, { attrs: { heading: "Filters" } });
    expect(sheet(view).open).toBe(false);
    expect(await view.call("open")).toEqual({ ok: true });
    expect(sheet(view).open).toBe(true);
    expect(view.query(`#${sheet(view).getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Filters",
    );
  });

  it("opens from its own button, and emits open", async () => {
    const view = await mountComponent(sideDrawer, { attrs: { trigger: "Filters" } });
    await view.act(() => press(view, "nd-button"));
    expect(sheet(view).open).toBe(true);
    expect(view.expectEvent("open")).toEqual({ open: true });
  });

  it("slides out when the page closes it, and says nothing about it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await opened();
    expect(await view.call("close")).toEqual({ ok: true });
    expect(sheet(view).classList.contains("leaving")).toBe(true);
    await slideOut(view);
    expect(sheet(view).open).toBe(false);
    expect(view.events).toHaveLength(0);
  });

  it("slides out before it closes, on Escape, as a dismissal", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await opened();
    await view.act(() =>
      sheet(view).dispatchEvent(new Event("cancel", { cancelable: true, bubbles: false })),
    );
    expect(view.expectEvent("close")).toEqual({ reason: "dismiss" });
    expect(sheet(view).classList.contains("leaving")).toBe(true);
    expect(sheet(view).open).toBe(true);
    await slideOut(view);
    expect(sheet(view).open).toBe(false);
    expect(sheet(view).classList.contains("leaving")).toBe(false);
  });

  it("closes from its close control and from a press on the backdrop", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await opened();
    await view.act(() => press(view, "nd-icon-button"));
    expect(view.expectEvent("close")).toEqual({ reason: "dismiss" });
    await slideOut(view);
    await view.call("open");
    await view.act(() => sheet(view).click());
    expect(view.events.at(-1)).toMatchObject({ name: "close", detail: { reason: "dismiss" } });
  });

  it("slides from the side asked, the bottom one with a grip", async () => {
    const end = await mountComponent(sideDrawer);
    expect(sheet(end).className).toBe("sheet end");
    expect(end.queryAll(".handle")).toHaveLength(0);
    const bottom = await mountComponent(sideDrawer, { attrs: { side: "bottom", size: "lg" } });
    expect(sheet(bottom).className).toBe("sheet bottom");
    expect(bottom.queryAll(".handle")).toHaveLength(1);
    const wide = await mountComponent(sideDrawer, { attrs: { side: "start", size: "lg" } });
    expect(sheet(wide).className).toBe("sheet start lg");
  });

  it("closes when its head is dragged a third of the way to its edge", async () => {
    const view = await opened();
    const grip = view.query(".grip");
    Object.defineProperty(sheet(view), "offsetWidth", { value: 300, configurable: true });
    const at = (type: string, clientX: number) =>
      grip.dispatchEvent(
        new PointerEvent(type, { clientX, clientY: 0, pointerId: 1, bubbles: true }),
      );
    await view.act(() => at("pointerdown", 100));
    await view.act(() => at("pointermove", 150));
    expect(sheet(view).style.getPropertyValue("--drag")).toBe("50px");
    await view.act(() => at("pointerup", 150));
    expect(view.events).toHaveLength(0);
    expect(sheet(view).style.getPropertyValue("--drag")).toBe("0px");
    await view.act(() => at("pointerdown", 100));
    await view.act(() => at("pointerup", 220));
    expect(view.expectEvent("close")).toEqual({ reason: "swipe" });
  });
});
