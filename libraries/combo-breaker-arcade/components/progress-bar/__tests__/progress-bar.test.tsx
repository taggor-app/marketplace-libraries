import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import progressBar from "../src/index";

afterEach(cleanup);

describe("cb-progress-bar", () => {
  it("is a progressbar with its range, value and name", async () => {
    const view = await mountComponent(progressBar, {
      attrs: { progress: "30", max: "120", label: "Upload", "value-text": "30 of 120 MB" },
    });
    const bar = view.query("[role=progressbar]");
    expect(bar.getAttribute("aria-label")).toBe("Upload");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("120");
    expect(bar.getAttribute("aria-valuenow")).toBe("30");
    expect(bar.getAttribute("aria-valuetext")).toBe("30 of 120 MB");
  });

  it("fills by the share reached", async () => {
    const view = await mountComponent(progressBar, { attrs: { progress: "25", max: "100" } });
    expect(view.query(".track").style.getPropertyValue("--p")).toBe("0.2500");
    await view.setAttribute("progress", "50");
    expect(view.query(".track").style.getPropertyValue("--p")).toBe("0.5000");
  });

  it("stops at full, and marks a full bar", async () => {
    const view = await mountComponent(progressBar, { attrs: { progress: "150", max: "100" } });
    const bar = view.query(".track");
    expect(bar.style.getPropertyValue("--p")).toBe("1.0000");
    expect(bar.getAttribute("aria-valuenow")).toBe("100");
    expect(bar.classList.contains("full")).toBe(true);
  });

  it("is empty for a range of zero", async () => {
    const view = await mountComponent(progressBar, { attrs: { progress: "5", max: "0" } });
    expect(view.query(".track").style.getPropertyValue("--p")).toBe("0.0000");
  });

  it("hides from screen readers when decorative", async () => {
    const view = await mountComponent(progressBar, { attrs: { decorative: "" } });
    expect(view.query(".track").getAttribute("aria-hidden")).toBe("true");
    expect(view.queryAll("[role=progressbar]")).toHaveLength(0);
  });
});
