import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import button from "../src/index";

afterEach(async () => {
  await cleanup();
});

describe("cb-button", () => {
  it("renders a real button with the page's label and no icon", async () => {
    const view = await mountComponent(button, { attrs: { label: "Get started" } });
    const control = view.query("button");
    expect(control.type).toBe("button");
    expect(control.textContent).toBe("Get started");
    expect(view.queryAll(".glyph")).toHaveLength(0);
    expect(view.failures).toHaveLength(0);
  });

  it("marks an arrow icon to hop ahead on hover", async () => {
    const view = await mountComponent(button, { attrs: { label: "Buy now", icon: "arrow-right" } });
    expect(view.query("button").textContent).toBe("Buy now");
    expect(view.queryAll(".glyph.slide .cb-icon")).toHaveLength(1);
  });

  it("applies the variant, size and icon side", async () => {
    const view = await mountComponent(button, {
      attrs: { variant: "outline", size: "lg", icon: "plus", "icon-side": "start" },
    });
    expect(view.query("button").className).toBe("btn outline lg");
    expect(view.queryAll(".fold.start .glyph.turn .cb-icon")).toHaveLength(1);
  });

  it("emits press once per click", async () => {
    const view = await mountComponent(button);
    await view.act(() => {
      view.query("button").click();
    });
    expect(view.expectEvent("press")).toEqual({});
    expect(view.events).toHaveLength(1);
  });

  it("keeps press inside the tree that draws the button", async () => {
    const view = await mountComponent(button);
    const heard: Event[] = [];
    view.element.addEventListener("cb-button:press", (event) => heard.push(event));
    await view.act(() => {
      view.query("button").click();
    });
    expect(heard).toHaveLength(1);
    expect(heard[0]?.bubbles).toBe(true);
    expect(heard[0]?.composed).toBe(false);
  });

  it("does not press while disabled", async () => {
    const view = await mountComponent(button, { attrs: { disabled: "" } });
    expect(view.query("button").disabled).toBe(true);
    await view.act(() => {
      view.query("button").click();
    });
    expect(view.events).toHaveLength(0);
  });

  it("becomes a link with `link`, and a disabled link has no address", async () => {
    const view = await mountComponent(button, { attrs: { link: "https://example.com/start" } });
    const anchor = view.query("a");
    expect(anchor.getAttribute("href")).toBe("https://example.com/start");
    expect(view.queryAll("button")).toHaveLength(0);

    await view.setAttribute("disabled", "");
    expect(view.query("a").hasAttribute("href")).toBe(false);
    expect(view.query("a").getAttribute("aria-disabled")).toBe("true");
  });

  it("shows and announces the state it is given", async () => {
    const view = await mountComponent(button, { attrs: { state: "busy" } });
    expect(view.query("button").classList.contains("busy")).toBe(true);
    expect(view.query("button").getAttribute("aria-busy")).toBe("true");
    expect(view.query("[role=status]").textContent).toBe("Working…");

    await view.setAttribute("state", "done");
    expect(view.query("button").classList.contains("done")).toBe(true);
    expect(view.query("button").hasAttribute("aria-busy")).toBe(false);
    expect(view.query(".cb-drawn").classList.contains("on")).toBe(true);
    expect(view.query("[role=status]").textContent).toBe("Done");
  });

  it("ignores a press while busy", async () => {
    const view = await mountComponent(button, { attrs: { state: "busy" } });
    await view.act(() => {
      view.query("button").click();
    });
    expect(view.events).toHaveLength(0);
  });

  it("speaks the page's language", async () => {
    document.documentElement.lang = "pt-BR";
    try {
      const view = await mountComponent(button, { attrs: { label: "Enviar", state: "busy" } });
      expect(view.query("[role=status]").textContent).toBe("Processando…");
    } finally {
      document.documentElement.lang = "";
    }
  });

  it("forces a theme on request", async () => {
    const view = await mountComponent(button, { attrs: { theme: "dark" } });
    expect(view.query(".root").className).toBe("cb cb-dark root");
  });

  it("submits the form around it with `submit`, and no form otherwise", async () => {
    const form = document.createElement("form");
    let submitted = 0;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitted += 1;
    });
    document.body.append(form);
    const view = await mountComponent(button, { attrs: { submit: "" } });
    form.append(view.element);
    await view.act(() => {
      view.query("button").click();
    });
    expect(submitted).toBe(1);
    expect(view.form?.value).toBeNull();
    form.remove();
  });
});

describe("cb-button's coins", () => {
  it("fly when the work ends in view, never for a button that mounts done", async () => {
    const done = await mountComponent(button, { attrs: { state: "done" } });
    expect(done.queryAll(".cb-burst")).toHaveLength(0);
    await cleanup();
    const view = await mountComponent(button, { attrs: { state: "busy" } });
    expect(view.queryAll(".cb-burst")).toHaveLength(0);
    await view.setAttribute("state", "done");
    expect(view.queryAll(".cb-burst .coin").length).toBeGreaterThan(0);
    expect(view.query(".cb-burst").getAttribute("aria-hidden")).toBe("true");
  });
});
