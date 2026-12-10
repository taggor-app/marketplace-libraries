import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import progressRings from "../src/index";
import { previewProps } from "#test/preview";

afterEach(cleanup);

const props = {
  rings: [
    { label: "Steps", value: 6000, max: 8000 },
    { label: "Water", value: 1, max: 2 },
  ],
};

describe("nd-progress-rings", () => {
  it("is a named group whose legend reads each goal with its progress", async () => {
    const view = await mountComponent(progressRings, { attrs: { heading: "Today" }, props });
    expect(view.query("[role=group]").getAttribute("aria-label")).toBe("Today");
    expect(view.queryAll(".row").map((row) => row.getAttribute("aria-label"))).toEqual([
      "Steps: 6,000 of 8,000, 75%",
      "Water: 1 of 2, 50%",
    ]);
    expect(view.query(".art").getAttribute("aria-hidden")).toBe("true");
  });

  it("draws one ring per goal", async () => {
    const view = await mountComponent(progressRings, { props });
    expect(view.queryAll(".ring")).toHaveLength(2);
  });

  it("highlights the goal whose row has the focus", async () => {
    const view = await mountComponent(progressRings, { props });
    await view.act(() => view.queryAll(".row")[1]?.dispatchEvent(new FocusEvent("focus")));
    expect(view.query(".root").classList.contains("has")).toBe(true);
    expect(view.queryAll(".ring")[1]?.classList.contains("on")).toBe(true);
    await view.act(() => view.queryAll(".row")[1]?.dispatchEvent(new FocusEvent("blur")));
    expect(view.query(".root").classList.contains("has")).toBe(false);
  });

  it("pins a goal on a press and unpins it on the next", async () => {
    const view = await mountComponent(progressRings, { props });
    await view.act(() => view.queryAll(".row")[0]?.click());
    expect(view.queryAll(".row")[0]?.getAttribute("aria-pressed")).toBe("true");
    expect(view.query(".root").classList.contains("has")).toBe(true);
    await view.act(() => view.queryAll(".row")[0]?.click());
    expect(view.queryAll(".row")[0]?.getAttribute("aria-pressed")).toBe("false");
  });

  it("draws no goals until the page gives them; the preview's show", async () => {
    const empty = await mountComponent(progressRings);
    expect(empty.queryAll(".row")).toHaveLength(0);
    const view = await mountComponent(progressRings, { props: previewProps("nd-progress-rings") });
    expect(view.queryAll(".row")).toHaveLength(3);
  });
});
