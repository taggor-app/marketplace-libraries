import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { key } from "#test/events";
import starRating from "../src/index";
import { THANKS_AFTER_MS } from "../src/stars";
import { previewProps } from "#test/preview";

afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

describe("nd-star-rating", () => {
  it("is a radio group named by its question, with five named stars and one tab stop", async () => {
    const view = await mountComponent(starRating, { attrs: { question: "How was the trip?" } });
    const group = view.query("[role=radiogroup]");
    expect(view.query(`#${group.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "How was the trip?",
    );
    const stars = view.queryAll("[role=radio]");
    expect(stars.map((star) => star.getAttribute("aria-label"))).toEqual([
      "1 of 5 stars",
      "2 of 5 stars",
      "3 of 5 stars",
      "4 of 5 stars",
      "5 of 5 stars",
    ]);
    expect(stars.filter((star) => star.tabIndex === 0)).toHaveLength(1);
    expect(view.query("[role=status]").textContent).toBe("Choose a rating");
  });

  it("moves the choice with the arrow keys and updates the caption", async () => {
    const { captions } = previewProps("nd-star-rating");
    const view = await mountComponent(starRating, { props: { captions } });
    const group = view.query("[role=radiogroup]");
    await view.act(() => key(group, "End"));
    expect(view.queryAll("[role=radio]")[4]?.getAttribute("aria-checked")).toBe("true");
    expect(view.query("[role=status]").textContent).toBe("Excellent");
    expect(view.transport.submissions).toHaveLength(0);
  });

  it("stores the score with its subject, then thanks", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await mountComponent(starRating, { attrs: { subject: "checkout" } });
    await view.act(() => view.queryAll("[role=radio]")[3]?.click());
    expect(view.transport.submissions[0]?.collection).toBe("ratings");
    expect(view.transport.submissions[0]?.body.data).toEqual({ subject: "checkout", score: 4 });
    expect(view.expectEvent("submit")).toEqual({ score: 4 });
    expect(view.query(".stars").classList.contains("shut")).toBe(true);
    await view.act(() => {
      vi.advanceTimersByTime(THANKS_AFTER_MS);
    });
    expect(view.query("[role=status]").textContent).toBe("Thanks for your rating");
  });

  it("locks the stars once a score is sent", async () => {
    const view = await mountComponent(starRating);
    await view.act(() => view.queryAll("[role=radio]")[1]?.click());
    await view.act(() => view.queryAll("[role=radio]")[4]?.click());
    expect(view.transport.submissions).toHaveLength(1);
    expect(view.queryAll("[role=radio]")[4]?.getAttribute("aria-disabled")).toBe("true");
  });

  it("lets the visitor try again when the score is refused, and says why", async () => {
    const view = await mountComponent(starRating, {
      respond: () => ({ ok: false, code: "rate_limited", fields: [] }),
    });
    await view.act(() => view.queryAll("[role=radio]")[2]?.click());
    expect(view.query(".stars").classList.contains("live")).toBe(true);
    expect(view.query("[role=alert]").textContent).not.toBe("");
    expect(view.events).toHaveLength(0);
  });

  it("uses the captions of the page", async () => {
    const view = await mountComponent(starRating, {
      props: { captions: ["1", "2", "3", "4", "Loved it"] },
    });
    await view.act(() => key(view.query("[role=radiogroup]"), "End"));
    expect(view.query("[role=status]").textContent).toBe("Loved it");
  });
});
