import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import donutChart from "../src/index";
import { previewProps } from "#test/preview";

afterEach(cleanup);

const props = {
  segments: [
    { label: "Video", value: 60 },
    { label: "Photos", value: 30 },
    { label: "Other", value: 10 },
  ],
};

describe("nd-donut-chart", () => {
  it("is a named group whose legend reads each part with its share", async () => {
    const view = await mountComponent(donutChart, {
      attrs: { heading: "Storage", unit: "GB" },
      props,
    });
    expect(view.query("[role=group]").getAttribute("aria-label")).toBe("Storage");
    expect(view.queryAll(".row").map((row) => row.getAttribute("aria-label"))).toEqual([
      "Video: 60\u00a0GB, 60% of total",
      "Photos: 30\u00a0GB, 30% of total",
      "Other: 10\u00a0GB, 10% of total",
    ]);
    expect(view.query("p.nd-sr").textContent).toBe("Total: 100\u00a0GB");
    expect(view.query(".ring").getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the total in the center until a part is highlighted", async () => {
    const view = await mountComponent(donutChart, { props });
    expect(view.query(".center .label").textContent).toBe("Total");
    expect(view.query(".center .share").textContent).toBe("3 categories");
    await view.act(() => view.queryAll(".row")[1]?.dispatchEvent(new FocusEvent("focus")));
    expect(view.query(".center .label").textContent).toBe("Photos");
    expect(view.query(".center .share").textContent).toBe("30% of total");
    expect(view.query(".root").classList.contains("has")).toBe(true);
    expect(view.queryAll(".arc")[1]?.classList.contains("on")).toBe(true);
  });

  it("pins a part on a press, emits select, and unpins on a second press", async () => {
    const view = await mountComponent(donutChart, { props });
    const row = view.queryAll(".row")[2];
    await view.act(() => row?.click());
    expect(view.expectEvent("select")).toEqual({ index: 2, label: "Other", value: 10 });
    expect(view.queryAll(".row")[2]?.getAttribute("aria-pressed")).toBe("true");
    await view.act(() => view.queryAll(".row")[2]?.click());
    expect(view.queryAll(".row")[2]?.getAttribute("aria-pressed")).toBe("false");
    expect(view.events).toHaveLength(1);
  });

  it("draws one arc per part, sized by its share", async () => {
    const view = await mountComponent(donutChart, { props });
    const lengths = view.queryAll(".arc").map((arc) => Number(arc.style.getPropertyValue("--len")));
    expect(lengths).toHaveLength(3);
    expect(lengths[0]).toBeGreaterThan(lengths[1] ?? 0);
    expect(lengths[1]).toBeGreaterThan(lengths[2] ?? 0);
  });

  it("draws no parts until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(donutChart);
    expect(empty.queryAll(".row")).toHaveLength(0);
    const view = await mountComponent(donutChart, { props: previewProps("nd-donut-chart") });
    expect(view.queryAll(".row")).toHaveLength(5);
  });
});
