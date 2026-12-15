import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import userAvatar from "../../../pieces/user-avatar/src/index";
import quoteCard from "../src/index";

beforeAll(() => registerChildren(userAvatar));
afterEach(cleanup);

describe("nd-quote-card", () => {
  it("is a figure with the quote and its author", async () => {
    const view = await mountComponent(quoteCard, {
      attrs: { quote: "It just works.", author: "Lin Wei", line: "Founder" },
    });
    expect(view.query("figure blockquote").textContent).toBe("It just works.");
    const author = child(view.query("figcaption"), "nd-user-avatar").shadowRoot;
    expect(author.querySelector(".name")?.textContent).toBe("Lin Wei");
    expect(author.querySelector(".line")?.textContent).toBe("Founder");
  });

  it("shows the stars it is given, named as a rating", async () => {
    const view = await mountComponent(quoteCard, {
      attrs: { quote: "It just works.", rating: "4" },
    });
    expect(view.query(".stars").getAttribute("aria-label")).toBe("4 stars out of 5");
    expect(view.queryAll(".stars svg.off")).toHaveLength(1);
  });

  it("gives a quote of the page no sample author and no stars", async () => {
    const view = await mountComponent(quoteCard, { attrs: { quote: "It just works." } });
    expect(view.queryAll("figcaption")).toHaveLength(0);
    expect(view.queryAll(".stars")).toHaveLength(0);
  });

  it("drops the surface with plain", async () => {
    const view = await mountComponent(quoteCard, { attrs: { plain: "" } });
    expect(view.query("figure").classList.contains("nd-tile")).toBe(false);
  });
});
