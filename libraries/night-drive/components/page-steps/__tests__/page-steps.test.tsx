import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import pageSteps from "../src/index";

afterEach(cleanup);

type View = Awaited<ReturnType<typeof mountComponent<typeof pageSteps>>>;
const named = (view: View, name: string) => view.query(`[aria-label="${name}"]`);

describe("nd-page-steps", () => {
  it("is a navigation that marks the current page and announces it", async () => {
    const view = await mountComponent(pageSteps, { attrs: { total: "20", page: "10" } });
    expect(view.query("nav").getAttribute("aria-label")).toBe("Pages");
    expect(view.query("[aria-current=page]").textContent).toBe("10");
    expect(view.query("[role=status]").textContent).toBe("Page 10 of 20");
    expect(view.queryAll(".gap")).toHaveLength(2);
  });

  it("moves on a press and emits change", async () => {
    const view = await mountComponent(pageSteps, { attrs: { total: "5", page: "2" } });
    await view.act(() => named(view, "Next page").click());
    expect(view.expectEvent("change")).toEqual({ page: 3 });
    await view.act(() => named(view, "Page 5").click());
    expect(view.expectEvent("change")).toEqual({ page: 5 });
    expect(view.query("[aria-current=page]").textContent).toBe("5");
  });

  it("stops at the ends", async () => {
    const view = await mountComponent(pageSteps, { attrs: { total: "3" } });
    expect((named(view, "Previous page") as HTMLButtonElement).disabled).toBe(true);
    await view.act(() => named(view, "Previous page").click());
    expect(view.events).toHaveLength(0);
  });

  it("makes every other page a link when the page gives a pattern", async () => {
    const view = await mountComponent(pageSteps, {
      attrs: { total: "3", page: "2", link: "/blog?page={page}" },
    });
    expect(named(view, "Page 1").getAttribute("href")).toBe("/blog?page=1");
    expect(named(view, "Next page").getAttribute("href")).toBe("/blog?page=3");
    expect(named(view, "Page 2").tagName).toBe("BUTTON");
  });

  it("follows the page when it changes", async () => {
    const view = await mountComponent(pageSteps, { attrs: { total: "9", page: "2" } });
    await view.setAttribute("page", "7");
    expect(view.query("[aria-current=page]").textContent).toBe("7");
    expect(view.events).toHaveLength(0);
  });
});
