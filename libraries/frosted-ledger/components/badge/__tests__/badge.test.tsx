import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import badge from "../src/index";

afterEach(cleanup);

describe("fl-badge", () => {
  it("shows its label", async () => {
    const view = await mountComponent(badge, { attrs: { label: "Beta" } });
    expect(view.query(".badge").textContent).toBe("Beta");
  });

  it("shows the count instead of the label, and the most with a plus past it", async () => {
    const view = await mountComponent(badge, { attrs: { label: "Inbox" }, props: { count: 7 } });
    expect(view.query(".badge").textContent).toBe("7");
    await view.setProps({ count: 120 });
    expect(view.query(".badge").textContent).toBe("99+");
    await view.setProps({ count: 120, max: 500 });
    expect(view.query(".badge").textContent).toBe("120");
  });

  it("formats the count in the page's language", async () => {
    const view = await mountComponent(badge, { props: { count: 1200, max: 5000 } });
    expect(view.query(".badge").textContent).toBe("1,200");
  });

  it("as a dot, shows no text and gives it to screen readers", async () => {
    const view = await mountComponent(badge, {
      attrs: { label: "Online", tone: "good" },
      props: { dot: true },
    });
    const dot = view.query(".badge");
    expect(dot.textContent).toBe("");
    expect(dot.getAttribute("role")).toBe("img");
    expect(dot.getAttribute("aria-label")).toBe("Online");
  });

  it("takes the site's wording for the plus", async () => {
    const view = await mountComponent(badge, {
      props: { count: 300, texts: { over: "more than {max}" } },
    });
    expect(view.query(".badge").textContent).toBe("more than 99");
  });
});
