import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import emptyState from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(button));
afterEach(cleanup);

const action = (root: ShadowRoot) => child(root, "nd-button").shadowRoot.querySelector("button");

describe("nd-empty-state", () => {
  it("draws only its scene until the page gives words; the preview's show", async () => {
    const empty = await mountComponent(emptyState);
    expect(empty.queryAll("h3, .text, nd-button")).toHaveLength(0);
    expect(empty.failures).toHaveLength(0);
    const view = await mountComponent(emptyState, { props: previewProps("nd-empty-state") });
    expect(view.query("h3").textContent).not.toBe("");
    expect(view.query(".text").textContent).not.toBe("");
    expect(action(view.shadowRoot)?.textContent).not.toBe("");
  });

  it("hides the illustration from screen readers", async () => {
    const view = await mountComponent(emptyState);
    expect(view.query("svg.art").getAttribute("aria-hidden")).toBe("true");
  });

  it("changes scene with the variant", async () => {
    const view = await mountComponent(emptyState, { attrs: { variant: "search" } });
    const first = view.query("svg").innerHTML;
    await view.setAttribute("variant", "offline");
    expect(view.query("svg").innerHTML).not.toBe(first);
  });

  it("uses the title, text and button text of the page", async () => {
    const view = await mountComponent(emptyState, {
      attrs: { heading: "No orders yet", text: "They will show up here.", cta: "Browse" },
    });
    expect(view.query("h3").textContent).toBe("No orders yet");
    expect(view.query(".text").textContent).toBe("They will show up here.");
    expect(action(view.shadowRoot)?.textContent).toBe("Browse");
  });

  it("emits press with the scene when the button is pressed", async () => {
    const view = await mountComponent(emptyState, { attrs: { variant: "inbox", cta: "Refresh" } });
    await view.act(() => action(view.shadowRoot)?.click());
    expect(view.expectEvent("press")).toEqual({ variant: "inbox" });
  });

  it("hides the button on request", async () => {
    const view = await mountComponent(emptyState, { attrs: { "hide-cta": "" } });
    expect(view.queryAll("nd-button")).toHaveLength(0);
  });

  it("shows the page's image in place of the scene, as decoration without `alt`", async () => {
    const view = await mountComponent(emptyState, {
      attrs: { image: "https://example.com/box.png" },
    });
    expect(view.query("img").getAttribute("alt")).toBe("");
    expect(view.queryAll("svg.art")).toHaveLength(0);
  });
});
