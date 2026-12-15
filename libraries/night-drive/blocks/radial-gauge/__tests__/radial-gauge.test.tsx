import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import deltaChip from "../../../pieces/delta-chip/src/index";
import radialGauge from "../src/index";

beforeAll(() => registerChildren(deltaChip));
afterEach(cleanup);

describe("nd-radial-gauge", () => {
  it("is a meter with its range, amount and a readable sentence", async () => {
    const view = await mountComponent(radialGauge, {
      attrs: { amount: "72", min: "0", max: "100", label: "Uptime", unit: "%" },
    });
    const meter = view.query("[role=meter]");
    expect(meter.getAttribute("aria-label")).toBe("Uptime");
    expect(meter.getAttribute("aria-valuemin")).toBe("0");
    expect(meter.getAttribute("aria-valuemax")).toBe("100");
    expect(meter.getAttribute("aria-valuenow")).toBe("72");
    expect(meter.getAttribute("aria-valuetext")).toBe("Uptime: 72% on a scale from 0 to 100");
  });

  it("sweeps the arc to the share of the scale", async () => {
    const view = await mountComponent(radialGauge, {
      attrs: { amount: "50", min: "0", max: "200" },
    });
    expect(view.query(".root").style.getPropertyValue("--arc")).toBe("60");
    expect(view.query(".root").style.getPropertyValue("--turn")).toBe("60deg");
  });

  it("holds the arc inside the scale", async () => {
    const view = await mountComponent(radialGauge, { attrs: { amount: "500", max: "100" } });
    expect(view.query(".root").style.getPropertyValue("--arc")).toBe("240");
  });

  it("shows the change as a delta chip, with its note", async () => {
    const view = await mountComponent(radialGauge, { attrs: { delta: "-3", note: "vs. May" } });
    const chip = child(view.shadowRoot, "nd-delta-chip").shadowRoot;
    expect(chip.querySelector(".nd-sr")?.textContent).toBe("down 3");
    expect(view.query(".foot").textContent).toContain("vs. May");
  });

  it("hides the chip without a change", async () => {
    const view = await mountComponent(radialGauge, { attrs: { delta: "0" } });
    expect(view.queryAll("nd-delta-chip")).toHaveLength(0);
    expect(view.queryAll(".foot")).toHaveLength(0);
  });

  it("hides the decorative copy of the number from screen readers", async () => {
    const view = await mountComponent(radialGauge);
    expect(view.query(".center").getAttribute("aria-hidden")).toBe("true");
  });
});
