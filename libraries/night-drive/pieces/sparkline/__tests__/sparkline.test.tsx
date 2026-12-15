import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import sparkline from "../src/index";

afterEach(cleanup);

describe("nd-sparkline", () => {
  it("is a slider over the points, named by one sentence about the series", async () => {
    const view = await mountComponent(sparkline, { props: { points: [10, 40, 5, 20] } });
    const image = view.query("[role=slider]");
    expect(image.getAttribute("aria-label")).toBe("Trend: from 10 to 20, lowest 5, highest 40");
    expect(image.getAttribute("tabindex")).toBe("0");
    expect(image.getAttribute("aria-valuenow")).toBe("3");
    expect(image.getAttribute("aria-valuetext")).toBe("20");
    expect(view.query("svg").getAttribute("aria-hidden")).toBe("true");
  });

  it("reads the label of the page instead", async () => {
    const view = await mountComponent(sparkline, {
      attrs: { label: "Sales are growing" },
      props: { points: [1, 2] },
    });
    expect(view.query("[role=slider]").getAttribute("aria-label")).toBe("Sales are growing");
  });

  it("draws a line and the area under it", async () => {
    const view = await mountComponent(sparkline, { props: { points: [1, 3, 2] } });
    const line = view.query(".line").getAttribute("d") ?? "";
    expect(line.startsWith("M0 ")).toBe(true);
    expect(view.query(".area").getAttribute("d")).toBe(`${line}L100 118L0 118Z`);
  });

  it("places the end dot at the height of the last point", async () => {
    const view = await mountComponent(sparkline, { props: { points: [0, 10] } });
    expect(view.query(".root").style.getPropertyValue("--y")).toBe("0");
  });

  it("walks the points with the keys, showing each value with its label", async () => {
    const view = await mountComponent(sparkline, {
      props: { points: [10, 40, 5, 20], labels: ["Mon", "Tue", "Wed", "Thu"] },
    });
    const plot = view.query("[role=slider]");
    await view.act(() => plot.dispatchEvent(new FocusEvent("focus")));
    expect(view.query(".root").classList.contains("on")).toBe(true);
    expect(view.query(".tip").textContent).toBe("20Thu");
    const press = (key: string) =>
      view.act(() => plot.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
    await press("ArrowLeft");
    expect(plot.getAttribute("aria-valuetext")).toBe("Wed: 5");
    expect(view.query(".tip").textContent).toBe("5Wed");
    await press("Home");
    expect(plot.getAttribute("aria-valuetext")).toBe("Mon: 10");
    expect(view.query(".cursor").style.getPropertyValue("--x")).toBe("0");
    await press("Escape");
    expect(view.query(".root").classList.contains("on")).toBe(false);
  });

  it("shows the value alone without labels", async () => {
    const view = await mountComponent(sparkline, { props: { points: [1, 2] } });
    await view.act(() => view.query("[role=slider]").dispatchEvent(new FocusEvent("focus")));
    expect(view.query(".tip").textContent).toBe("2");
  });

  it("draws nothing with fewer than two points", async () => {
    const view = await mountComponent(sparkline, { props: { points: [5] } });
    expect(view.queryAll("svg")).toHaveLength(0);
    expect(view.queryAll("[role=slider]")).toHaveLength(0);
    expect(view.failures).toHaveLength(0);
  });
});
