import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import iconButton from "../../../pieces/icon-button/src/index";
import modalDialog from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(button, iconButton));
afterEach(cleanup);

type View = Awaited<ReturnType<typeof mountComponent<typeof modalDialog>>>;
const dialog = (view: View) => view.query("dialog") as HTMLDialogElement;
const press = (view: View, tag: string, index = 0) =>
  child(view.shadowRoot, tag, index).shadowRoot.querySelector("button")?.click();
/** A dialog the page opened. */
const opened = async (given: Record<string, string>) => {
  const view = await mountComponent(modalDialog, { attrs: given });
  await view.call("open");
  return view;
};
const attrs = { heading: "Delete the file?", text: "It cannot be restored.", confirm: "Delete" };

describe("nd-modal-dialog", () => {
  it("stays closed until the page opens it, named by its heading and described by its text", async () => {
    const view = await mountComponent(modalDialog, { attrs });
    expect(dialog(view).open).toBe(false);
    expect(await view.call("open")).toEqual({ ok: true });
    expect(dialog(view).open).toBe(true);
    const box = dialog(view);
    expect(view.query(`#${box.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Delete the file?",
    );
    expect(view.query(`#${box.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "It cannot be restored.",
    );
  });

  it("opens from its own button, and emits open", async () => {
    const view = await mountComponent(modalDialog, { attrs: { ...attrs, trigger: "Delete…" } });
    await view.act(() => press(view, "nd-button"));
    expect(dialog(view).open).toBe(true);
    expect(view.expectEvent("open")).toEqual({ open: true });
  });

  it("closes when the page closes it, without a close event", async () => {
    const view = await opened(attrs);
    expect(await view.call("close")).toEqual({ ok: true });
    expect(dialog(view).open).toBe(false);
    expect(view.events).toHaveLength(0);
  });

  it("says how it was closed: the main button, the second one, the close control", async () => {
    const view = await opened({ ...attrs, cancel: "Keep" });
    // Inside the dialog: the close control, then the second button and the main one.
    await view.act(() => press(view, "nd-button", 1));
    expect(view.expectEvent("close")).toEqual({ reason: "confirm" });
    expect(dialog(view).open).toBe(false);
  });

  it("closes on Escape and on the close control as a dismissal", async () => {
    const view = await opened(attrs);
    await view.act(() =>
      dialog(view).dispatchEvent(new Event("cancel", { cancelable: true, bubbles: false })),
    );
    expect(view.expectEvent("close")).toEqual({ reason: "dismiss" });
    await view.call("open");
    await view.act(() => press(view, "nd-icon-button"));
    expect(view.events.at(-1)).toMatchObject({ name: "close", detail: { reason: "dismiss" } });
  });

  it("with persistent, only its buttons close it", async () => {
    const view = await opened({ ...attrs, persistent: "" });
    expect(view.queryAll("nd-icon-button")).toHaveLength(0);
    await view.act(() =>
      dialog(view).dispatchEvent(new Event("cancel", { cancelable: true, bubbles: false })),
    );
    expect(dialog(view).open).toBe(true);
    expect(view.events).toHaveLength(0);
  });

  it("draws only what the page gives: no buttons, no text of its own", async () => {
    const preview = await mountComponent(modalDialog, { props: previewProps("nd-modal-dialog") });
    expect(preview.query(".h").textContent).toBe("Leave without saving?");
    expect(preview.queryAll("nd-button")).toHaveLength(3);
    const own = await mountComponent(modalDialog, { attrs: { heading: "Notice" } });
    expect(own.queryAll("nd-button")).toHaveLength(0);
    expect(own.queryAll(".text")).toHaveLength(0);
  });
});
