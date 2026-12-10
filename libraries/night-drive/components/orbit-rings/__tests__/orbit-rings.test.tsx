import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import orbitRings from "../src/index";
import { previewProps } from "#test/preview";

afterEach(cleanup);

const nodes = [
  { label: "Forms", icon: "form" as const },
  { label: "Store", icon: "cart" as const, ring: 2 },
];

describe("nd-orbit-rings", () => {
  it("is a named group whose nodes are buttons with their label as name", async () => {
    const view = await mountComponent(orbitRings, { attrs: { center: "Acme" }, props: { nodes } });
    expect(view.query("[role=group]").getAttribute("aria-label")).toBe("Acme and what it connects");
    expect(view.queryAll("li button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Forms",
      "Store",
    ]);
    expect(view.queryAll("li svg").every((svg) => svg.getAttribute("aria-hidden") === "true")).toBe(
      true,
    );
  });

  it("emits select with the node pressed", async () => {
    const view = await mountComponent(orbitRings, { props: { nodes } });
    await view.act(() => view.queryAll("li button")[1]?.click());
    expect(view.expectEvent("select")).toEqual({ id: "Store", label: "Store", index: 1 });
  });

  it("brings the focused node forward and holds the orbit", async () => {
    const view = await mountComponent(orbitRings, { props: { nodes } });
    await view.act(() => view.queryAll("li button")[0]?.dispatchEvent(new FocusEvent("focus")));
    expect(view.query(".root").classList.contains("hold")).toBe(true);
    expect(view.queryAll("li")[0]?.classList.contains("act")).toBe(true);
    expect(view.query(".center").classList.contains("picked")).toBe(true);
  });

  it("stands still at speed zero", async () => {
    const view = await mountComponent(orbitRings, { attrs: { speed: "0" }, props: { nodes } });
    expect(view.queryAll("li").every((item) => item.classList.contains("still"))).toBe(true);
  });

  it("draws no nodes until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(orbitRings);
    expect(empty.queryAll("li")).toHaveLength(0);
    const view = await mountComponent(orbitRings, { props: previewProps("nd-orbit-rings") });
    expect(view.queryAll("li").length).toBeGreaterThan(3);
  });
});
