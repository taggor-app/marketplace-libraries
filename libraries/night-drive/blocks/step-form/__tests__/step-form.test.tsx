import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { typeInto } from "#test/events";
import { child, registerChildren } from "#test/children";
import button from "../../../pieces/button/src/index";
import checkBox from "../../../pieces/check-box/src/index";
import choiceGroup from "../../../pieces/choice-group/src/index";
import dateField from "../../../pieces/date-field/src/index";
import selectMenu from "../../../pieces/select-menu/src/index";
import successPanel from "../../../pieces/success-panel/src/index";
import textField from "../../../pieces/text-field/src/index";
import stepForm from "../src/index";
import { previewProps } from "#test/preview";

beforeAll(() =>
  registerChildren(button, checkBox, choiceGroup, dateField, selectMenu, successPanel, textField),
);
afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

type View = Awaited<ReturnType<typeof mountComponent<typeof stepForm>>>;
/** The steps of the preview: a request in three steps (topic, timeline and message, contact). */
const { steps: sample } = previewProps("nd-step-form");
const shown = (view: View) => view.query(".step.now");
const next = (view: View) =>
  child(view.shadowRoot, "nd-button", 1).shadowRoot.querySelector("button")?.click();
const back = (view: View) =>
  child(view.shadowRoot, "nd-button", 0).shadowRoot.querySelector("button")?.click();
const choose = (view: View, index: number) =>
  child(shown(view), "nd-choice-group")
    .shadowRoot.querySelectorAll<HTMLElement>("[role=radio]")
    [index]?.click();
const type = (view: View, field: number, text: string) => {
  const control = child(shown(view), "nd-text-field", field).shadowRoot.querySelector<
    HTMLInputElement | HTMLTextAreaElement
  >("input, textarea");
  if (control === null) throw new Error("no field");
  typeInto(control, text);
};
/** Answers the first two steps and lands on the contact step. */
const reachContact = async (view: View) => {
  await view.act(() => choose(view, 1));
  await view.act(() => next(view));
  await view.act(() => choose(view, 2));
  await view.act(() => next(view));
};

describe("nd-step-form", () => {
  it("draws no step until the page gives them", async () => {
    const empty = await mountComponent(stepForm);
    expect(empty.queryAll(".step:not(.done)")).toHaveLength(0);
  });

  it("is a named form that starts on its first step", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    expect(view.query("form").getAttribute("aria-label")).toBe("Project request");
    expect(shown(view).querySelector("h3")?.textContent).toBe("Step 1 of 3: What do you need?");
    expect(view.queryAll(".step")).toHaveLength(4);
  });

  it("refuses to continue without a choice, with an alert, and forgives once one is made", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await view.act(() => next(view));
    expect(shown(view).querySelector("[role=alert]")?.textContent).toBe(
      "Choose one option to continue.",
    );
    expect(view.events).toHaveLength(0);
    await view.act(() => choose(view, 0));
    expect(shown(view).querySelector("[role=alert]")).toBeNull();
  });

  it("moves forward and back between steps, emitting step", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await view.act(() => choose(view, 0));
    await view.act(() => next(view));
    expect(view.expectEvent("step")).toEqual({ step: 2 });
    expect(shown(view).querySelector("h3")?.textContent).toBe("Step 2 of 3: Tell us a bit more");
    await view.act(() => back(view));
    expect(view.expectEvent("step")).toEqual({ step: 1 });
  });

  it("checks the contact step: an empty name and a malformed address are refused on the fields", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await reachContact(view);
    type(view, 1, "ada@example");
    await view.act();
    await view.act(() => next(view));
    const [name, email] = [0, 1].map(
      (index) => child(shown(view), "nd-text-field", index).shadowRoot,
    );
    expect(name?.querySelector(".msg.err")?.textContent).toBe("Fill in this field.");
    expect(email?.querySelector(".msg.err")?.textContent).toBe("Enter a valid e-mail address.");
    expect(view.transport.submissions).toHaveLength(0);
  });

  it("stores the request and ends on a summary, without leaking the name or the address", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await reachContact(view);
    type(view, 0, " Ada Lovelace ");
    type(view, 1, "ada@example.com");
    await view.act();
    await view.act(() => next(view));
    expect(view.transport.submissions[0]?.collection).toBe("requests");
    expect(view.transport.submissions[0]?.body.data).toEqual({
      answers: [
        { id: "topic", label: "What do you need?", value: "An online store" },
        { id: "timeline", label: "When do you want to start?", value: "No rush" },
        { id: "name", label: "Name", value: "Ada Lovelace" },
        { id: "email", label: "E-mail", value: "ada@example.com" },
      ],
      email: "ada@example.com",
    });
    expect(view.expectEvent("submit")).toEqual({
      picked: [
        { id: "topic", value: "An online store" },
        { id: "timeline", value: "No rush" },
      ],
    });
    expect(view.transport.tracked.map((event) => event.props)).toEqual([
      { step: 1, of: 3 },
      { step: 2, of: 3 },
      { step: 3, of: 3 },
      { ok: true },
    ]);
    expect(JSON.stringify(view.events)).not.toContain("Ada");
    expect(view.query("form").classList.contains("sent")).toBe(true);
    expect(view.query(".step.now").classList.contains("done")).toBe(true);
    // The summary shows the answers marked with summary, typed ones too, on the visitor's screen.
    expect(view.queryAll(".sum dt").map((item) => item.textContent)).toEqual([
      "What do you need?",
      "When do you want to start?",
      "E-mail",
    ]);
    expect(view.queryAll(".sum dd").map((item) => item.textContent)).toEqual([
      "An online store",
      "No rush",
      "ada@example.com",
    ]);
    expect(view.query("[role=status]").textContent).toBe(
      "Request sent. We will get back to you by e-mail.",
    );
  });

  it("sends the optional message when there is one", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await view.act(() => choose(view, 0));
    await view.act(() => next(view));
    await view.act(() => choose(view, 0));
    type(view, 0, "Launch in May.");
    await view.act();
    await view.act(() => next(view));
    type(view, 0, "Ada");
    type(view, 1, "ada@example.com");
    await view.act();
    await view.act(() => next(view));
    expect(view.transport.submissions[0]?.body.data).toMatchObject({
      answers: expect.arrayContaining([
        { id: "message", label: "Anything we should know?", value: "Launch in May." },
      ]) as unknown,
    });
  });

  it("stays on the contact step and says why when the request is refused", async () => {
    const view = await mountComponent(stepForm, {
      props: { steps: sample },
      respond: () => ({ ok: false, code: "rate_limited", fields: [] }),
    });
    await reachContact(view);
    type(view, 0, "Ada");
    type(view, 1, "ada@example.com");
    await view.act();
    await view.act(() => next(view));
    expect(shown(view).querySelector("h3")?.textContent).toContain("Step 3 of 3");
    expect(shown(view).querySelector("p.err[role=alert]")?.textContent).not.toBe("");
    expect(view.events.filter((event) => event.name === "submit")).toHaveLength(0);
  });

  it("starts over when the page resets it: first step, empty answers, a new funnel", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await reachContact(view);
    type(view, 0, "Ada Lovelace");
    type(view, 1, "ada@example.com");
    await view.act();
    await view.act(() => next(view));
    expect(view.query("form").classList.contains("sent")).toBe(true);
    const events = view.events.length;
    expect(await view.call("reset")).toEqual({ ok: true });
    expect(view.query("form").classList.contains("sent")).toBe(false);
    expect(view.query(".step.now .h").textContent).toContain("Step 1 of 3");
    expect(view.queryAll(".sum")).toHaveLength(0);
    expect(view.events).toHaveLength(events);
    expect(view.transport.tracked.at(-1)?.props).toEqual({ step: 1, of: 3 });
    // The picked answers are gone: the form asks for the first choice again.
    await view.act(() => next(view));
    expect(view.queryAll(".step.now [role=alert]")).toHaveLength(1);
    // And so are the typed ones.
    await reachContact(view);
    const name = child(shown(view), "nd-text-field", 0).shadowRoot.querySelector("input");
    expect(name?.value).toBe("");
  });

  it("tracks each step once, the first time the visitor reaches it", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await view.act(() => choose(view, 1));
    await view.act(() => next(view));
    await view.act(() => back(view));
    await view.act(() => next(view));
    expect(view.transport.tracked.map((event) => event.props)).toEqual([
      { step: 1, of: 3 },
      { step: 2, of: 3 },
    ]);
  });

  it("shows no summary when no field asks for one", async () => {
    const steps = [{ heading: "Hi", fields: [{ id: "name", label: "Name", required: true }] }];
    const view = await mountComponent(stepForm, { props: { steps } });
    type(view, 0, "Ada");
    await view.act();
    await view.act(() => next(view));
    expect(view.query(".step.now").classList.contains("done")).toBe(true);
    expect(view.queryAll(".sum")).toHaveLength(0);
  });

  it("moves the focus to the heading of the step it lands on", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await view.act(() => choose(view, 1));
    await view.act(() => next(view));
    expect(view.shadowRoot.activeElement).toBe(shown(view).querySelector("[data-head]"));
  });

  it("moves the focus to the first field it refuses", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    await reachContact(view);
    await view.act(() => next(view));
    const first = child(shown(view), "nd-text-field", 0).element;
    expect(view.shadowRoot.activeElement).toBe(first);
  });

  it("shows the server's word on the e-mail field when it refuses the address", async () => {
    const view = await mountComponent(stepForm, {
      props: { steps: sample },
      respond: () => ({
        ok: false,
        code: "validation_failed",
        fields: [{ path: "email", message: "This address bounces." }],
      }),
    });
    await reachContact(view);
    type(view, 0, "Ada");
    type(view, 1, "ada@example.com");
    await view.act();
    await view.act(() => next(view));
    const email = child(shown(view), "nd-text-field", 1).shadowRoot;
    expect(email.querySelector(".msg.err")?.textContent).toBe("This address bounces.");
    expect(shown(view).querySelector("p.err[role=alert]")).toBeNull();
  });

  it("carries a honeypot field that people never see", async () => {
    const view = await mountComponent(stepForm, { props: { steps: sample } });
    const trap = view.query("input[name=website]");
    expect(trap.tabIndex).toBe(-1);
    expect(trap.closest("[aria-hidden=true]")).not.toBeNull();
  });

  describe("with the page's own steps", () => {
    const steps = [
      {
        heading: "About your team",
        text: "Two quick questions.",
        note: "We only use this to answer you.",
        fields: [
          { id: "company", label: "Company", required: true },
          { id: "size", label: "Team size", kind: "select" as const, options: ["1 to 10", "11+"] },
          { id: "site", label: "Website", kind: "url" as const },
        ],
      },
      {
        heading: "Almost there",
        fields: [
          { id: "tools", label: "Tools", kind: "multiple" as const, options: ["Docs", "Chat"] },
          { id: "start", label: "Start date", kind: "date" as const },
          { id: "terms", label: "I accept the terms", kind: "check" as const, required: true },
        ],
      },
    ];
    const mount = () => mountComponent(stepForm, { props: { steps } });

    it("draws each kind of field with its own component, and marks the optional ones", async () => {
      const view = await mount();
      expect(view.queryAll(".step")).toHaveLength(3);
      expect(shown(view).querySelector("h3")?.textContent).toBe("Step 1 of 2: About your team");
      expect(shown(view).querySelector(".lead")?.textContent).toBe("Two quick questions.");
      expect(shown(view).querySelectorAll("nd-text-field")).toHaveLength(2);
      expect(
        child(shown(view), "nd-select-menu").shadowRoot.querySelector("#label")?.textContent,
      ).toBe("Team size (optional)");
      expect(shown(view).querySelector(".note")?.textContent).toBe(
        "We only use this to answer you.",
      );
      expect(view.queryAll(".note")).toHaveLength(1);
    });

    it("refuses a missing answer and a malformed address before moving on", async () => {
      const view = await mount();
      type(view, 1, "not a link");
      await view.act();
      await view.act(() => next(view));
      const [company, site] = [0, 1].map(
        (index) => child(shown(view), "nd-text-field", index).shadowRoot,
      );
      expect(company?.querySelector(".msg.err")?.textContent).toBe("Fill in this field.");
      expect(site?.querySelector(".msg.err")?.textContent).toBe(
        "Enter a web address, starting with https://",
      );
      expect(view.events).toHaveLength(0);
    });

    it("stores every answer under its id and label, and holds back for an unticked box", async () => {
      const view = await mount();
      type(view, 0, "Kiln");
      await view.act();
      await view.act(() =>
        child(shown(view), "nd-select-menu").shadowRoot.querySelector("button")?.click(),
      );
      await view.act(() =>
        child(shown(view), "nd-select-menu")
          .shadowRoot.querySelectorAll<HTMLElement>("[role=option]")[1]
          ?.click(),
      );
      await view.act(() => next(view));
      const boxes = child(shown(view), "nd-choice-group").shadowRoot.querySelectorAll<HTMLElement>(
        "[role=checkbox]",
      );
      await view.act(() => boxes[0]?.click());
      await view.act(() => boxes[1]?.click());
      await view.act(() => next(view));
      expect(
        child(shown(view), "nd-check-box").shadowRoot.querySelector("[role=alert]")?.textContent,
      ).toBe("Tick this box to continue.");
      expect(view.transport.submissions).toHaveLength(0);

      await view.act(() =>
        child(shown(view), "nd-check-box").shadowRoot.querySelector("button")?.click(),
      );
      await view.act(() => next(view));
      expect(view.transport.submissions[0]?.body.data).toEqual({
        answers: [
          { id: "company", label: "Company", value: "Kiln" },
          { id: "size", label: "Team size", value: "11+" },
          { id: "tools", label: "Tools", value: "Docs, Chat" },
          { id: "terms", label: "I accept the terms", value: "Yes" },
        ],
      });
      expect(view.events.at(-1)).toMatchObject({
        name: "submit",
        detail: {
          picked: [
            { id: "size", value: "11+" },
            { id: "tools", value: "Docs, Chat" },
            { id: "terms", value: "Yes" },
          ],
        },
      });
      expect(JSON.stringify(view.events)).not.toContain("Kiln");
    });
  });
});
