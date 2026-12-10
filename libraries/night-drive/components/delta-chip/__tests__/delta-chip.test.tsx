import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import deltaChip from "../src/index";

afterEach(cleanup);

describe("nd-delta-chip", () => {
  it("shows a rise as good, in words for a screen reader", async () => {
    const view = await mountComponent(deltaChip, { attrs: { delta: "12" } });
    const chip = view.query(".chip");
    expect(chip.classList.contains("down")).toBe(false);
    expect(chip.classList.contains("bad")).toBe(false);
    expect(view.query(".nd-sr").textContent).toBe("up 12%");
    expect(view.query("[aria-hidden=true]:not(svg)").textContent).toBe("12%");
  });

  it("shows a drop as bad, with the triangle down", async () => {
    const view = await mountComponent(deltaChip, { attrs: { delta: "-4.5" } });
    const chip = view.query(".chip");
    expect(chip.classList.contains("down")).toBe(true);
    expect(chip.classList.contains("bad")).toBe(true);
    expect(view.query(".nd-sr").textContent).toBe("down 4.5%");
  });

  it("swaps good and bad with `invert`", async () => {
    const drop = await mountComponent(deltaChip, { attrs: { delta: "-8", invert: "" } });
    expect(drop.query(".chip").classList.contains("bad")).toBe(false);
    await drop.setAttribute("delta", "8");
    expect(drop.query(".chip").classList.contains("bad")).toBe(true);
  });

  it("is neutral without a change, with no triangle", async () => {
    const view = await mountComponent(deltaChip, { attrs: { delta: "0" } });
    expect(view.query(".chip").classList.contains("flat")).toBe(true);
    expect(view.queryAll("svg")).toHaveLength(0);
    expect(view.query(".nd-sr").textContent).toBe("no change");
  });

  it("uses the unit it is given", async () => {
    const view = await mountComponent(deltaChip, { attrs: { delta: "3", unit: " pts" } });
    expect(view.query(".nd-sr").textContent).toBe("up 3\u00a0pts");
  });
});
