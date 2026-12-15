import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { key } from "#test/events";
import { child, registerChildren } from "#test/children";
import deltaChip from "../../../pieces/delta-chip/src/index";
import lineChart from "../src/index";

beforeAll(() => registerChildren(deltaChip));
afterEach(cleanup);

const props = { values: [100, 80, 120], labels: ["Jan", "Feb", "Mar"] };

describe("nd-line-chart", () => {
  it("reads the last value, and the whole series as a table", async () => {
    const view = await mountComponent(lineChart, {
      attrs: { heading: "Visits", unit: "k" },
      props,
    });
    expect(view.query(".value .nd-sr").textContent).toBe("120k");
    expect(view.query("caption").textContent).toBe("Visits");
    expect(view.queryAll("tbody tr").map((row) => row.textContent)).toEqual([
      "Jan100k",
      "Feb80k",
      "Mar120k",
    ]);
  });

  it("shows the change against the point before as a delta chip", async () => {
    const view = await mountComponent(lineChart, { props });
    const chip = child(view.shadowRoot, "nd-delta-chip").shadowRoot;
    expect(chip.querySelector(".nd-sr")?.textContent).toBe("up 50%");
    expect(view.query(".foot").textContent).toContain("vs. Feb");
  });

  it("hides the chip when nothing changed", async () => {
    const view = await mountComponent(lineChart, { props: { values: [5, 5] } });
    expect(view.queryAll("nd-delta-chip")).toHaveLength(0);
  });

  it("is a slider over the points that starts on the last one", async () => {
    const view = await mountComponent(lineChart, { props });
    const plot = view.query("[role=slider]");
    expect(plot.getAttribute("aria-valuemax")).toBe("2");
    expect(plot.getAttribute("aria-valuenow")).toBe("2");
    expect(plot.getAttribute("aria-valuetext")).toBe("Mar: 120");
  });

  it("scrubs with the arrow keys and shows the cursor", async () => {
    const view = await mountComponent(lineChart, { props });
    const plot = view.query("[role=slider]");
    await view.act(() => key(plot, "ArrowLeft"));
    expect(plot.getAttribute("aria-valuetext")).toBe("Feb: 80");
    expect(plot.classList.contains("on")).toBe(true);
    expect(view.query(".tip").textContent).toBe("80Feb");
    await view.act(() => key(plot, "Escape"));
    expect(plot.classList.contains("on")).toBe(false);
  });

  it("hides the drawing from screen readers", async () => {
    const view = await mountComponent(lineChart, { props });
    for (const svg of view.queryAll("svg")) {
      expect(svg.closest("[aria-hidden=true]")).not.toBeNull();
    }
  });

  it("emits select with the point chosen by Enter", async () => {
    const view = await mountComponent(lineChart, {
      props: { values: [4, 8, 6], labels: ["Mon", "Tue", "Wed"] },
    });
    await view.act(() =>
      view
        .query("[role=slider]")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
    );
    expect(view.expectEvent("select")).toEqual({ index: 2, label: "Wed", value: 6 });
  });
});
