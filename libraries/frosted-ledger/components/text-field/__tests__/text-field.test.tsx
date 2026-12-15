import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { typeInto } from "#test/events";
import textField from "../src/index";

afterEach(cleanup);

type Control = HTMLInputElement | HTMLTextAreaElement;
const type = (input: Control, text: string) => {
  typeInto(input, text);
};
const blur = (input: Control) => input.dispatchEvent(new FocusEvent("blur"));

describe("fl-text-field", () => {
  it("is a labelled text input by default", async () => {
    const view = await mountComponent(textField, { attrs: { label: "Company" } });
    const input = view.query("input");
    expect(input.type).toBe("text");
    expect(view.query(`label[for=${input.id}]`).textContent).toBe("Company");
    expect(view.failures).toHaveLength(0);
  });

  it("marks a required field, for everyone", async () => {
    const view = await mountComponent(textField, { attrs: { required: "" } });
    expect(view.query("input").getAttribute("aria-required")).toBe("true");
    expect(view.query(".star").getAttribute("aria-hidden")).toBe("true");
  });

  it("checks an email as it is typed and announces a right one", async () => {
    const view = await mountComponent(textField, { attrs: { kind: "email" } });
    await view.act(() => type(view.query("input"), "ada@"));
    expect(view.expectEvent("change")).toEqual({ valid: false });
    expect(view.query("[role=status]").textContent).toBe("");
    await view.act(() => type(view.query("input"), "ada@example.com"));
    expect(view.expectEvent("change")).toEqual({ valid: true });
    expect(view.query(".root").classList.contains("ok")).toBe(true);
    expect(view.query("[role=status]").textContent).toBe("Looks good");
  });

  it("draws no check with hideCheck, and still validates and announces", async () => {
    const view = await mountComponent(textField, { attrs: { kind: "email", "hide-check": "" } });
    expect(view.queryAll(".mark")).toHaveLength(0);
    await view.act(() => type(view.query("input"), "ada@example.com"));
    expect(view.expectEvent("change")).toEqual({ valid: true });
    expect(view.query("[role=status]").textContent).toBe("Looks good");
    expect(view.queryAll(".mark")).toHaveLength(0);
  });

  it("never puts the text in an event", async () => {
    const view = await mountComponent(textField);
    await view.act(() => type(view.query("input"), "a secret"));
    expect(JSON.stringify(view.events)).not.toContain("a secret");
  });

  it("shows the problem after the field is left, tied to the input", async () => {
    const view = await mountComponent(textField, { attrs: { kind: "email", required: "" } });
    const input = view.query("input");
    expect(view.queryAll(".msg")).toHaveLength(0);
    await view.act(() => blur(input));
    expect(view.query(".msg").textContent).toBe("This field is required.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(view.query(".msg").id);
    await view.act(() => type(input, "ada@example.com"));
    expect(view.queryAll(".msg")).toHaveLength(0);
    expect(input.hasAttribute("aria-invalid")).toBe(false);
  });

  it("shows the hint while nothing is wrong", async () => {
    const view = await mountComponent(textField, { attrs: { hint: "We never share it." } });
    expect(view.query(".msg").textContent).toBe("We never share it.");
    expect(view.query(".msg").classList.contains("err")).toBe(false);
  });

  it("shows an error from the page, and tells the page when the text changes", async () => {
    const view = await mountComponent(textField, { attrs: { error: "That code expired." } });
    expect(view.query(".msg.err").textContent).toBe("That code expired.");
    expect(view.query("input").getAttribute("aria-invalid")).toBe("true");
    expect(view.form?.validity.valid).toBe(false);
    await view.act(() => type(view.query("input"), "NEW"));
    expect(view.expectEvent("input")).toEqual({});
    await view.setAttribute("error", null);
    expect(view.queryAll(".msg.err")).toHaveLength(0);
    expect(view.form?.validity.valid).toBe(true);
  });

  it("submits its text with a form and blocks a wrong one", async () => {
    const view = await mountComponent(textField, { attrs: { kind: "email", required: "" } });
    expect(view.form?.value).toBe("");
    expect(view.form?.validity.valid).toBe(false);
    expect(view.form?.validationMessage).toBe("This field is required.");
    await view.act(() => type(view.query("input"), "ada@example.com"));
    expect(view.form?.value).toBe("ada@example.com");
    expect(view.form?.validity.valid).toBe(true);
  });

  it("starts with the text of the page", async () => {
    const view = await mountComponent(textField, { attrs: { value: "Ada" } });
    expect(view.query("input").value).toBe("Ada");
    expect(view.query(".root").classList.contains("filled")).toBe(true);
    expect(view.form?.value).toBe("Ada");
  });

  it("cuts the text at maxLength and counts it", async () => {
    const view = await mountComponent(textField, { attrs: { "max-length": "5", counter: "" } });
    await view.act(() => type(view.query("input"), "abcdefgh"));
    expect(view.query("input").value).toBe("abcde");
    expect(view.query(".count .fl-sr").textContent).toBe("5 of 5 characters");
    expect(view.query(".count").classList.contains("full")).toBe(true);
  });

  it("becomes a text area with more than one row", async () => {
    const view = await mountComponent(textField, { attrs: { rows: "4", label: "Message" } });
    const area = view.query("textarea");
    expect(area.getAttribute("rows")).toBe("4");
    expect(view.queryAll("input")).toHaveLength(0);
    await view.act(() => type(area, "Hello\nthere"));
    expect(view.form?.value).toBe("Hello\nthere");
  });

  it("refuses input while disabled", async () => {
    const view = await mountComponent(textField, { attrs: { disabled: "" } });
    expect(view.query("input").disabled).toBe(true);
  });
});
