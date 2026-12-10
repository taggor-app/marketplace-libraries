import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { key } from "#test/events";
import barChart from "../src/index";

afterEach(cleanup);

const props = { values: [10, 40, 25], labels: ["Jan", "Feb", "Mar"] };

describe("nd-bar-chart", () => {
  it("reads the total, and the whole series as a table", async () => {
    const view = await mountComponent(barChart, { attrs: { heading: "Sales", unit: "k" }, props });
    expect(view.query(".value .nd-sr").textContent).toBe("75k total");
    expect(view.query("caption").textContent).toBe("Sales");
    const rows = view.queryAll("tbody tr").map((row) => row.textContent);
    expect(rows).toEqual(["Jan10k", "Feb40k", "Mar25k"]);
  });

  it("is a slider over the bars that starts on the tallest", async () => {
    const view = await mountComponent(barChart, { props });
    const plot = view.query("[role=slider]");
    expect(plot.getAttribute("aria-valuemin")).toBe("0");
    expect(plot.getAttribute("aria-valuemax")).toBe("2");
    expect(plot.getAttribute("aria-valuenow")).toBe("1");
    expect(plot.getAttribute("aria-valuetext")).toBe("Feb: 40");
    expect(view.queryAll(".col.peak")).toHaveLength(1);
    expect(view.query(".best.nd-chip").textContent).toBe("Peak: Feb");
  });

  it("moves between bars with the arrow keys and highlights the bar", async () => {
    const view = await mountComponent(barChart, { props });
    const plot = view.query("[role=slider]");
    await view.act(() => key(plot, "ArrowRight"));
    expect(plot.getAttribute("aria-valuetext")).toBe("Mar: 25");
    expect(view.queryAll(".col")[2]?.classList.contains("on")).toBe(true);
    await view.act(() => key(plot, "Home"));
    expect(plot.getAttribute("aria-valuetext")).toBe("Jan: 10");
  });

  it("emits select for Enter on the current bar and for a click on a bar", async () => {
    const view = await mountComponent(barChart, { props });
    await view.act(() => key(view.query("[role=slider]"), "Enter"));
    expect(view.expectEvent("select")).toEqual({ index: 1, label: "Feb", value: 40 });
    await view.act(() => view.queryAll(".col")[0]?.click());
    expect(view.expectEvent("select")).toEqual({ index: 0, label: "Jan", value: 10 });
  });

  it("sizes each bar by its share of the scale", async () => {
    const view = await mountComponent(barChart, { props });
    const heights = view.queryAll(".col").map((col) => col.style.getPropertyValue("--h"));
    expect(heights).toEqual(["25", "100", "62.5"]);
  });

  it("labels bars by their place when the page gives no labels, and draws none without values", async () => {
    const view = await mountComponent(barChart, { props: { values: [1, 2] } });
    expect(view.queryAll(".name").map((name) => name.textContent)).toEqual(["1", "2"]);
    const empty = await mountComponent(barChart);
    expect(empty.queryAll(".name")).toHaveLength(0);
  });
});
