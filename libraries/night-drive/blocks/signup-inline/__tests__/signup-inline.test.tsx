import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { typeInto } from "#test/events";
import { child, registerChildren } from "#test/children";
import { MIN_BUSY_MS } from "../../../shared/submit";
import button from "../../../pieces/button/src/index";
import signupInline from "../src/index";

beforeAll(() => registerChildren(button));
afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

type View = Awaited<ReturnType<typeof mountComponent<typeof signupInline>>>;
const type = (view: View, text: string) => {
  const input = view.query("input");
  typeInto(input, text);
};
const press = (view: View) =>
  child(view.shadowRoot, "nd-button").shadowRoot.querySelector("button")?.click();
const buttonState = (view: View) =>
  child(view.shadowRoot, "nd-button").shadowRoot.querySelector("button")?.className;

describe("nd-signup-inline", () => {
  it("is a form with a labelled e-mail field and a button that submits it", async () => {
    const view = await mountComponent(signupInline, {
      attrs: { texts: JSON.stringify({ cta: "Join" }) },
    });
    const input = view.query("input");
    expect(input.name).toBe("email");
    expect(input.type).toBe("email");
    expect(view.query(`label[for=${input.id}]`).textContent).toBe("E-mail address");
    expect(
      child(view.shadowRoot, "nd-button").shadowRoot.querySelector("button")?.textContent,
    ).toBe("Join");
  });

  it("refuses a malformed address with an alert tied to the field, and sends nothing", async () => {
    const view = await mountComponent(signupInline);
    type(view, "ada@");
    await view.act(() => press(view));
    const input = view.query("input[name=email]");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const alert = view.query("[role=alert]");
    expect(alert.textContent).toBe("Enter a valid e-mail address.");
    expect(input.getAttribute("aria-describedby")).toBe(alert.id);
    expect(view.transport.submissions).toHaveLength(0);
    type(view, "ada@e");
    await view.act();
    expect(view.queryAll("[role=alert]")).toHaveLength(0);
  });

  it("stores the address, shows the work and then the confirmation", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await mountComponent(signupInline);
    type(view, "ada@example.com");
    await view.act(() => press(view));
    expect(view.transport.submissions).toHaveLength(1);
    expect(view.transport.submissions[0]?.collection).toBe("subscribers");
    expect(view.transport.submissions[0]?.body.data).toEqual({ email: "ada@example.com" });
    expect(buttonState(view)).toContain("busy");
    await view.act(() => {
      vi.advanceTimersByTime(MIN_BUSY_MS);
    });
    expect(buttonState(view)).toContain("done");
    expect(view.query("[role=status]").textContent).toBe("You are on the list. Thank you!");
    expect(view.expectEvent("submit")).toEqual({});
    expect(view.transport.tracked.map((event) => event.name)).toEqual(["signup"]);
  });

  it("never puts the address in an event or a tracked interaction", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = await mountComponent(signupInline);
    type(view, "ada@example.com");
    await view.act(() => press(view));
    await view.act(() => {
      vi.advanceTimersByTime(MIN_BUSY_MS);
    });
    expect(JSON.stringify(view.events)).not.toContain("ada@");
    expect(view.transport.tracked.map((event) => event.props)).toEqual([{ ok: true }]);
  });

  it("goes back to the field and says why when the signup is refused", async () => {
    const view = await mountComponent(signupInline, {
      respond: () => ({ ok: false, code: "rate_limited", fields: [] }),
    });
    type(view, "ada@example.com");
    await view.act(() => press(view));
    expect(buttonState(view)).toBe("btn");
    expect(view.query("[role=alert]").textContent).not.toBe("");
    expect(view.events).toHaveLength(0);
  });

  it("carries a honeypot field that people never see", async () => {
    const view = await mountComponent(signupInline);
    const trap = view.query("input[name=website]");
    expect(trap.tabIndex).toBe(-1);
    expect(trap.closest("[aria-hidden=true]")).not.toBeNull();
  });
});
