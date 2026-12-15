import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import articleCard from "../src/index";

beforeAll(() => registerChildren(button));
afterEach(cleanup);

const attrs = {
  heading: "Trail guide",
  badge: "New",
  text: "Three easy trails for a day out.",
  cta: "Open",
};
type View = Awaited<ReturnType<typeof mountComponent<typeof articleCard>>>;
const action = (view: View) =>
  child(view.shadowRoot, "nd-button").shadowRoot.querySelector("button");

describe("nd-article-card", () => {
  it("is an article with its tag, a real heading, its text and its button", async () => {
    const view = await mountComponent(articleCard, { attrs });
    expect(view.query("article")).not.toBeNull();
    expect(view.query(".nd-chip").textContent).toBe("New");
    expect(view.query("h3").textContent).toBe("Trail guide");
    expect(view.query(".text").textContent).toBe("Three easy trails for a day out.");
    expect(action(view)?.textContent).toBe("Open");
  });

  it("emits press from its button", async () => {
    const view = await mountComponent(articleCard, { attrs });
    await view.act(() => action(view)?.click());
    expect(view.expectEvent("press")).toEqual({});
  });

  it("shows only what the page gives", async () => {
    const view = await mountComponent(articleCard, { attrs: { heading: "Trail guide" } });
    expect(view.queryAll(".nd-chip, .text, nd-button")).toHaveLength(0);
    expect(view.query("h3").textContent).toBe("Trail guide");
  });

  it("draws the card without a heading, with only the parts the page gave", async () => {
    const view = await mountComponent(articleCard, { attrs: { text: "A short trip." } });
    expect(view.queryAll("article")).toHaveLength(1);
    expect(view.queryAll("h1, h2, h3, h4, h5, h6")).toHaveLength(0);
    expect(view.query(".text").textContent).toBe("A short trip.");
    expect(view.failures).toHaveLength(0);
  });

  it("names its drawing for screen readers, and swaps it for the page's image", async () => {
    const view = await mountComponent(articleCard, { attrs });
    expect(view.query("svg[role=img]").getAttribute("aria-label")).toBe(
      "Illustration: the sun over rolling hills",
    );
    await view.setAttribute("image", "https://example.com/hills.jpg");
    expect(view.query("svg[role=img]").classList.contains("off")).toBe(true);
  });
});
