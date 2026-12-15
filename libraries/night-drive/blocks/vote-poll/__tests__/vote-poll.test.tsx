import { cleanup, mountComponent } from "@taggor/component/testing";
import type { MemoryTally } from "@taggor/component/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import votePoll from "../src/index";

afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

const props = {
  options: [
    { id: "tea", label: "Tea" },
    { id: "coffee", label: "Coffee" },
  ],
};
/** Taggor's answer: three votes for tea so far. */
const threeForTea: MemoryTally = () => ({
  ok: true,
  total: 3,
  counts: { tea: 3 },
  truncated: false,
});

describe("nd-vote-poll", () => {
  it("is a section named by its question, with one button per option and no result yet", async () => {
    const view = await mountComponent(votePoll, {
      attrs: { question: "Tea or coffee?" },
      props,
      tally: threeForTea,
    });
    const section = view.query("section");
    expect(view.query(`#${section.getAttribute("aria-labelledby") ?? ""}`).textContent).toBe(
      "Tea or coffee?",
    );
    const options = view.queryAll("li button");
    expect(options.map((option) => option.querySelector(".label")?.textContent)).toEqual([
      "Tea",
      "Coffee",
    ]);
    expect(options.every((option) => !option.hasAttribute("aria-pressed"))).toBe(true);
    expect(view.query(".foot").textContent).toBe("Pick one to see the results");
  });

  it("counts this poll's votes per option once it is seen", async () => {
    const view = await mountComponent(votePoll, {
      attrs: { "poll-id": "drinks" },
      props,
      tally: threeForTea,
    });
    await view.act();
    expect(view.transport.counts).toEqual([
      { collection: "votes", query: { by: "option", where: { poll_id: "drinks" } } },
    ]);
  });

  it("stores the vote, adds it to the count, marks the visitor's choice and announces it", async () => {
    const view = await mountComponent(votePoll, {
      attrs: { "poll-id": "drinks" },
      props,
      tally: threeForTea,
    });
    await view.act();
    await view.act(() => view.queryAll("li button")[1]?.click());
    expect(view.transport.submissions[0]?.collection).toBe("votes");
    expect(view.transport.submissions[0]?.body.data).toEqual({
      poll_id: "drinks",
      option: "coffee",
    });
    expect(view.expectEvent("submit")).toEqual({ option: "coffee", index: 1 });
    const options = view.queryAll("li button");
    expect(options.map((option) => option.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
    expect(options.map((option) => option.style.getPropertyValue("--share"))).toEqual(["75", "25"]);
    expect(options[0]?.classList.contains("lead")).toBe(true);
    expect(view.query(".foot").textContent).toBe("4 votes");
    expect(view.query("[role=status]").textContent).toBe(
      "Thanks for voting. Coffee has 25% of 4 votes.",
    );
    // The count from before the vote is enough: no second one.
    expect(view.transport.counts).toHaveLength(1);
  });

  it("keeps the count when a site's text for it leaves out {n}", async () => {
    const view = await mountComponent(votePoll, {
      attrs: { "poll-id": "drinks" },
      props: { ...props, texts: { votes: "votos", yours: "Seu voto" } },
      tally: threeForTea,
    });
    await view.act();
    await view.act(() => view.queryAll("li button")[1]?.click());
    // "votos" alone would drop the number, so the component's own text stands.
    expect(view.query(".foot").textContent).toBe("4 votes");
    expect(view.query("li button[aria-pressed=true] .nd-sr").textContent).toBe(" (Seu voto)");
  });

  it("uses a site's text for the count that keeps {n}", async () => {
    const view = await mountComponent(votePoll, {
      attrs: { "poll-id": "drinks" },
      props: { ...props, texts: { votes: "{n} votos" } },
      tally: threeForTea,
    });
    await view.act();
    await view.act(() => view.queryAll("li button")[0]?.click());
    expect(view.query(".foot").textContent).toBe("4 votos");
  });

  it("counts again after the vote when the first count failed, and takes it as it is", async () => {
    let calls = 0;
    const view = await mountComponent(votePoll, {
      props,
      tally: () => {
        calls += 1;
        return calls === 1
          ? { ok: false, code: "rate_limited", fields: [] }
          : { ok: true, total: 4, counts: { tea: 3, coffee: 1 }, truncated: false };
      },
    });
    await view.act();
    await view.act(() => view.queryAll("li button")[1]?.click());
    await view.act();
    expect(view.transport.counts).toHaveLength(2);
    expect(view.query(".foot").textContent).toBe("4 votes");
  });

  it("keeps the vote but says so when the votes cannot be counted", async () => {
    const view = await mountComponent(votePoll, {
      props,
      tally: () => ({ ok: false, code: "rate_limited", fields: [] }),
    });
    await view.act();
    await view.act(() => view.queryAll("li button")[0]?.click());
    await view.act();
    expect(view.query("section").classList.contains("counted")).toBe(false);
    expect(view.queryAll("li button")[0]?.style.getPropertyValue("--share")).toBe("0");
    expect(view.query(".foot").textContent).toBe(
      "Your vote is in. The results could not be loaded.",
    );
    expect(view.expectEvent("submit")).toEqual({ option: "tea", index: 0 });
  });

  it("takes one vote only", async () => {
    const view = await mountComponent(votePoll, { props, tally: threeForTea });
    await view.act(() => view.queryAll("li button")[0]?.click());
    await view.act(() => view.queryAll("li button")[1]?.click());
    expect(view.transport.submissions).toHaveLength(1);
    expect(view.queryAll("li button")[1]?.getAttribute("aria-disabled")).toBe("true");
  });

  it("takes the vote back when it is refused, and says why", async () => {
    const view = await mountComponent(votePoll, {
      props,
      tally: threeForTea,
      respond: () => ({ ok: false, code: "rate_limited", fields: [] }),
    });
    await view.act(() => view.queryAll("li button")[0]?.click());
    expect(view.queryAll("li button")[0]?.hasAttribute("aria-pressed")).toBe(false);
    expect(view.query("[role=alert]").textContent).not.toBe("");
    expect(view.events).toHaveLength(0);
  });
});
