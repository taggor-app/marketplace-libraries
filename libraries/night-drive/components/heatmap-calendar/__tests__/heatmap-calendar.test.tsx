import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { key } from "#test/events";
import heatmapCalendar from "../src/index";
import { previewProps } from "#test/preview";

afterEach(cleanup);

const values = Array.from({ length: 14 }, (_, at) => at);

describe("nd-heatmap-calendar", () => {
  it("is a named, described grid with a row per weekday", async () => {
    const view = await mountComponent(heatmapCalendar, {
      attrs: { heading: "Runs" },
      props: { values },
    });
    const grid = view.query("[role=grid]");
    expect(grid.getAttribute("aria-label")).toBe("Runs");
    expect(view.query(`#${grid.getAttribute("aria-describedby") ?? ""}`).textContent).toBe(
      "Use the arrow keys to move between days",
    );
    expect(view.queryAll("[role=row]")).toHaveLength(7);
    expect(view.queryAll("[role=gridcell]")).toHaveLength(14);
  });

  it("names every day with its value, and reads the total", async () => {
    const view = await mountComponent(heatmapCalendar, {
      attrs: { unit: "km" },
      props: { values },
    });
    const names = view.queryAll("[role=gridcell]").map((cell) => cell.getAttribute("aria-label"));
    expect(names[0]).toBe("Mon, week 1: 0\u00a0km");
    expect(names).toContain("Sun, week 2: 13\u00a0km");
    expect(view.query(".value .nd-sr").textContent).toBe("91\u00a0km");
  });

  it("uses real dates when it knows the first day", async () => {
    const view = await mountComponent(heatmapCalendar, {
      attrs: { start: "2026-03-02" },
      props: { values },
    });
    const first = view.query("[role=gridcell]").getAttribute("aria-label") ?? "";
    expect(first).toBe("Mon, Mar 2: 0");
  });

  it("has one tab stop and moves between days with the arrow keys", async () => {
    const view = await mountComponent(heatmapCalendar, { props: { values } });
    const stops = () => view.queryAll("[role=gridcell]").filter((cell) => cell.tabIndex === 0);
    expect(stops()).toHaveLength(1);
    const before = stops()[0]?.getAttribute("aria-label");
    await view.act(() => key(stops()[0] as HTMLElement, "ArrowLeft"));
    expect(stops()).toHaveLength(1);
    expect(stops()[0]?.getAttribute("aria-label")).not.toBe(before);
  });

  it("shows only the last weeks asked for", async () => {
    const view = await mountComponent(heatmapCalendar, {
      attrs: { weeks: "1" },
      props: { values },
    });
    expect(view.queryAll("[role=gridcell]")).toHaveLength(7);
  });

  it("draws no days until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(heatmapCalendar);
    expect(empty.queryAll("[role=gridcell]")).toHaveLength(0);
    const view = await mountComponent(heatmapCalendar, {
      props: previewProps("nd-heatmap-calendar"),
    });
    expect(view.queryAll("[role=gridcell]").length).toBeGreaterThan(7);
  });

  it("emits select with the day chosen by Enter", async () => {
    const view = await mountComponent(heatmapCalendar, { props: { values: [0, 3, 5] } });
    await view.act(() =>
      view
        .query("[role=grid]")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
    );
    expect(view.expectEvent("select")).toMatchObject({ index: 2, value: 5 });
  });
});
