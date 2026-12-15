import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import deltaChip from "../../../pieces/delta-chip/src/index";
import segmentedControl from "../../../pieces/segmented-control/src/index";
import sparkline from "../../../pieces/sparkline/src/index";
import kpiCard from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() => registerChildren(deltaChip, segmentedControl, sparkline));
afterEach(cleanup);

const periods = [
  { id: "week", label: "7d", value: 1200, delta: 8, points: [1, 4, 2, 6] },
  { id: "month", label: "30d", value: 5400, delta: -3, points: [9, 7, 8, 5] },
];
const radios = (root: ShadowRoot) =>
  Array.from(
    child(root, "nd-segmented-control").shadowRoot.querySelectorAll<HTMLElement>("[role=radio]"),
  );
const chipText = (root: ShadowRoot) =>
  child(root, "nd-delta-chip").shadowRoot.querySelector(".nd-sr")?.textContent;

describe("nd-kpi-card", () => {
  it("is a named section that reads the number of the first period", async () => {
    const view = await mountComponent(kpiCard, {
      attrs: { label: "Orders", unit: "k" },
      props: { periods },
    });
    expect(view.query("section").getAttribute("aria-label")).toBe("Orders");
    expect(view.query(".value .nd-sr").textContent).toBe("1,200k");
    expect(view.query(".value").getAttribute("aria-live")).toBe("polite");
    expect(chipText(view.shadowRoot)).toBe("up 8%");
  });

  it("offers one option per period on the switch", async () => {
    const view = await mountComponent(kpiCard, { props: { periods } });
    expect(radios(view.shadowRoot).map((radio) => radio.textContent)).toEqual(["7d", "30d"]);
  });

  it("moves to another period: number, change, sparkline, and a change event", async () => {
    const view = await mountComponent(kpiCard, { props: { periods } });
    await view.act(() => radios(view.shadowRoot)[1]?.click());
    expect(view.expectEvent("change")).toEqual({ selected: "month" });
    expect(view.query(".value .nd-sr").textContent).toBe("5,400");
    expect(chipText(view.shadowRoot)).toBe("down 3%");
    expect(
      child(view.shadowRoot, "nd-sparkline")
        .shadowRoot.querySelector("[role=slider]")
        ?.getAttribute("aria-label"),
    ).toBe("Trend: from 9 to 5, lowest 5, highest 9");
  });

  it("hides the switch with one period, the chip without a change and the line without points", async () => {
    const view = await mountComponent(kpiCard, {
      props: { periods: [{ id: "all", label: "All", value: 10 }] },
    });
    expect(view.queryAll("nd-segmented-control")).toHaveLength(0);
    expect(view.queryAll("nd-delta-chip")).toHaveLength(0);
    expect(view.queryAll("nd-sparkline")).toHaveLength(0);
  });

  it("draws no periods until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(kpiCard);
    expect(empty.queryAll("nd-segmented-control")).toHaveLength(0);
    const view = await mountComponent(kpiCard, { props: previewProps("nd-kpi-card") });
    expect(radios(view.shadowRoot)).toHaveLength(3);
  });
});
