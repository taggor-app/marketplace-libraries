import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import dataTable from "../src/index";

afterEach(cleanup);

const props = {
  columns: [
    { label: "Plan", sortable: true },
    { label: "Seats" },
    { label: "Price", align: "end" as const, sortable: true },
  ],
  rows: [
    ["Team", "10", "$49"],
    ["Solo", "1", "$9"],
    ["Scale", "50", "$199"],
  ],
};
type View = Awaited<ReturnType<typeof mountComponent<typeof dataTable>>>;
const firstCells = (view: View) =>
  view.queryAll("tbody tr").map((row) => row.querySelector("th")?.textContent);

describe("nd-data-table", () => {
  it("keeps a hidden heading for screen readers", async () => {
    const view = await mountComponent(dataTable, {
      attrs: { heading: "Plans", "hide-heading": "" },
      props,
    });
    expect(view.query("caption").classList.contains("nd-sr")).toBe(true);
  });

  it("is a table with a caption, column headings and a heading per row", async () => {
    const view = await mountComponent(dataTable, { attrs: { heading: "Plans" }, props });
    expect(view.query("caption").textContent).toBe("Plans");
    expect(view.query("[role=region]").getAttribute("aria-label")).toBe("Plans");
    expect(view.queryAll("thead th").map((head) => head.getAttribute("scope"))).toEqual([
      "col",
      "col",
      "col",
    ]);
    expect(view.queryAll("tbody th[scope=row]")).toHaveLength(3);
    expect(view.queryAll("td.end")).toHaveLength(3);
  });

  it("sorts on a press of a sortable heading, says so and emits sort", async () => {
    const view = await mountComponent(dataTable, { props });
    const price = view.query('[aria-label="Sort by Price"]');
    await view.act(() => price.click());
    expect(firstCells(view)).toEqual(["Solo", "Team", "Scale"]);
    expect(view.queryAll("thead th")[2]?.getAttribute("aria-sort")).toBe("ascending");
    expect(view.query("[role=status]").textContent).toBe("Sorted by Price, ascending");
    expect(view.expectEvent("sort")).toEqual({ column: 2, direction: "ascending" });
    await view.act(() => price.click());
    expect(firstCells(view)).toEqual(["Scale", "Team", "Solo"]);
    await view.act(() => price.click());
    expect(firstCells(view)).toEqual(["Team", "Solo", "Scale"]);
    expect(view.events.at(-1)).toMatchObject({ detail: { column: 2, direction: "none" } });
  });

  it("gives a heading that does not sort no button", async () => {
    const view = await mountComponent(dataTable, { props });
    expect(view.queryAll("thead button")).toHaveLength(2);
  });

  it("says when there are no rows", async () => {
    const view = await mountComponent(dataTable, {
      attrs: { texts: JSON.stringify({ empty: "No plans yet." }) },
      props: { columns: props.columns, rows: [] },
    });
    expect(view.query(".none").textContent).toBe("No plans yet.");
    expect(view.query(".none").getAttribute("colspan")).toBe("3");
  });
});
