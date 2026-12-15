import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { typeInto } from "#test/events";
import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import successPanel from "../../../pieces/success-panel/src/index";
import textField from "../../../pieces/text-field/src/index";
import scoreSurvey from "../src/index";

beforeAll(() => registerChildren(button, successPanel, textField));
afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

type View = Awaited<ReturnType<typeof mountComponent<typeof scoreSurvey>>>;
const pick = (view: View, score: number) => view.queryAll("[role=radio]")[score]?.click();
const comment = (view: View, text: string) => {
  const area = child(view.shadowRoot, "nd-text-field").shadowRoot.querySelector("textarea");
  if (area === null) throw new Error("no comment field");
  typeInto(area, text);
};
const send = (view: View) =>
  child(view.shadowRoot, "nd-button").shadowRoot.querySelector("button")?.click();
const thanks = (view: View) => child(view.shadowRoot, "nd-success-panel").shadowRoot;

describe("nd-score-survey", () => {
  it("is a radio group named by its question, from 0 to 10, with nothing chosen", async () => {
    const view = await mountComponent(scoreSurvey, {
      attrs: { question: "Would you recommend us?" },
    });
    const group = view.query("[role=radiogroup]");
    expect(view.query(`#${group.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Would you recommend us?",
    );
    const cells = view.queryAll("[role=radio]");
    expect(cells.map((cell) => cell.textContent)).toEqual(SCORES);
    expect(cells.every((cell) => cell.getAttribute("aria-checked") === "false")).toBe(true);
    expect(cells.filter((cell) => cell.tabIndex === 0)).toHaveLength(1);
  });

  it("runs the trail up to and under the chosen score", async () => {
    const view = await mountComponent(scoreSurvey);
    await view.act(() => pick(view, 8));
    const lit = view.queryAll("[role=radio]").map((cell) => cell.classList.contains("in"));
    expect(lit.indexOf(false)).toBe(9);
    expect(lit.slice(0, 9).every(Boolean)).toBe(true);
  });

  it("asks a follow-up that fits the score", async () => {
    const view = await mountComponent(scoreSurvey);
    const question = () =>
      child(view.shadowRoot, "nd-text-field").shadowRoot.querySelector("label")?.textContent;
    await view.act(() => pick(view, 3));
    expect(question()).toBe("What should we do better?");
    await view.act(() => pick(view, 10));
    expect(question()).toBe("What did you like the most?");
  });

  it("stores the score with the comment, then thanks and moves the focus there", async () => {
    const view = await mountComponent(scoreSurvey, { attrs: { survey: "spring" } });
    await view.act(() => pick(view, 9));
    await view.act(() => comment(view, "  Fast and kind.  "));
    await view.act(() => send(view));
    expect(view.transport.submissions[0]?.collection).toBe("responses");
    expect(view.transport.submissions[0]?.body.data).toEqual({
      survey: "spring",
      score: 9,
      comment: "Fast and kind.",
    });
    expect(view.expectEvent("submit")).toEqual({ score: 9 });
    expect(thanks(view).querySelector("h3")?.textContent).toBe("Thanks for your feedback");
    expect(thanks(view).querySelector("p")?.textContent).toBe("You answered 9 out of 10.");
    expect(view.query("[role=status]").textContent).toBe(
      "Thanks for your feedback. You answered 9 out of 10.",
    );
  });

  it("leaves the comment out when it is empty, and never tracks it", async () => {
    const view = await mountComponent(scoreSurvey);
    await view.act(() => pick(view, 6));
    await view.act(() => send(view));
    expect(view.transport.submissions[0]?.body.data).toEqual({ survey: "recommend", score: 6 });
    expect(view.transport.tracked.map((event) => event.props)).toEqual([{ score: 6 }]);
  });

  it("sends nothing without a score", async () => {
    const view = await mountComponent(scoreSurvey);
    await view.act(() =>
      view.query("form").dispatchEvent(new Event("submit", { cancelable: true })),
    );
    expect(view.transport.submissions).toHaveLength(0);
  });

  it("says why when the response is refused, and keeps the form", async () => {
    const view = await mountComponent(scoreSurvey, {
      respond: () => ({ ok: false, code: "rate_limited", fields: [] }),
    });
    await view.act(() => pick(view, 8));
    await view.act(() => send(view));
    expect(view.query("[role=alert]").textContent).not.toBe("");
    expect(view.query("form").classList.contains("shut")).toBe(false);
    expect(view.events).toHaveLength(0);
  });

  it("names the two ends of the scale for screen readers", async () => {
    const view = await mountComponent(scoreSurvey, {
      attrs: { "low-label": "Never", "high-label": "For sure" },
    });
    const cells = view.queryAll("[role=radio]");
    expect(cells[0]?.getAttribute("aria-label")).toBe("0, Never");
    expect(cells[10]?.getAttribute("aria-label")).toBe("10, For sure");
    expect(cells[5]?.hasAttribute("aria-label")).toBe(false);
  });
});

const SCORES = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
