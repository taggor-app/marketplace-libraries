import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { typeInto } from "#test/events";
import codeField from "../src/index";

afterEach(cleanup);

type View = Awaited<ReturnType<typeof mountComponent<typeof codeField>>>;
const input = (view: View) => view.query("input");
const boxes = (view: View) => view.queryAll(".box").map((box) => box.textContent);

describe("nd-code-field", () => {
  it("is one labelled input for the browser's one-time code, drawn as boxes", async () => {
    const view = await mountComponent(codeField, {
      attrs: { label: "Code", hint: "Check your mail." },
    });
    const field = input(view);
    expect(view.query(`label[for=${field.id}]`).textContent).toBe("Code");
    expect(field.getAttribute("autocomplete")).toBe("one-time-code");
    expect(field.getAttribute("inputmode")).toBe("numeric");
    expect(field.getAttribute("aria-describedby")).toBe("hint");
    expect(boxes(view)).toEqual(["", "", "", "", "", ""]);
  });

  it("fills a box per character and keeps only what belongs to the code", async () => {
    const view = await mountComponent(codeField, { attrs: { length: "4" } });
    await view.act(() => typeInto(input(view), "1a2"));
    expect(boxes(view)).toEqual(["1", "2", "", ""]);
    expect(input(view).value).toBe("12");
    expect(view.events).toHaveLength(0);
  });

  it("takes a pasted code at once, tells the page it is complete, never the code", async () => {
    const view = await mountComponent(codeField, { attrs: { length: "4" } });
    await view.act(() => typeInto(input(view), "98 76"));
    expect(boxes(view)).toEqual(["9", "8", "7", "6"]);
    expect(view.expectEvent("change")).toEqual({ complete: true });
    expect(JSON.stringify(view.events)).not.toContain("9876");
    // Complete is not correct: no check until the page says the code passed.
    expect(view.queryAll(".mark")).toHaveLength(0);
    await view.act(() => typeInto(input(view), "987"));
    expect(view.events.at(-1)).toMatchObject({ detail: { complete: false } });
  });

  it("takes a whole message pasted in, however long, and keeps the code", async () => {
    const view = await mountComponent(codeField);
    // No length limit on the input: the browser would cut a pasted message before it is read.
    expect(input(view).hasAttribute("maxlength")).toBe(false);
    await view.act(() => typeInto(input(view), "Your code is 98-76-54. It expires in 10 minutes."));
    expect(boxes(view)).toEqual(["9", "8", "7", "6", "5", "4"]);
  });

  it("shows the page's check: a spinner while busy, then a check once done", async () => {
    const view = await mountComponent(codeField, { attrs: { length: "4" } });
    await view.act(() => typeInto(input(view), "1234"));
    await view.setAttribute("state", "busy");
    expect(view.query(".mark .nd-spin")).not.toBeNull();
    expect(input(view).readOnly).toBe(true);
    expect(view.query("[role=status]").textContent).toBe("Checking the code…");
    // The code holds still while the page checks it.
    await view.act(() => typeInto(input(view), "9"));
    expect(boxes(view)).toEqual(["1", "2", "3", "4"]);
    await view.setAttribute("state", "done");
    expect(view.query(".mark").classList.contains("done")).toBe(true);
    expect(input(view).readOnly).toBe(false);
    expect(view.query("[role=status]").textContent).toBe("Code confirmed");
  });

  it("shows no check for a short code or a refused one, even when done", async () => {
    const view = await mountComponent(codeField, { attrs: { length: "4", state: "done" } });
    await view.act(() => typeInto(input(view), "12"));
    expect(view.queryAll(".mark")).toHaveLength(0);
    await view.act(() => typeInto(input(view), "1234"));
    await view.setAttribute("error", "This code expired.");
    expect(view.queryAll(".mark")).toHaveLength(0);
  });

  it("empties itself when the page clears it, focused for the code to be typed again", async () => {
    const view = await mountComponent(codeField, { attrs: { length: "4", required: "" } });
    await view.act(() => typeInto(input(view), "1234"));
    const before = view.events.length;
    expect(await view.call("clear")).toEqual({ ok: true });
    expect(boxes(view)).toEqual(["", "", "", ""]);
    expect(input(view).value).toBe("");
    expect(view.shadowRoot.activeElement).toBe(input(view));
    expect(view.events).toHaveLength(before);
    expect(view.form?.value).toBeNull();
    expect(view.queryAll("[role=alert]")).toHaveLength(0);
  });

  it("reads a text code in capitals", async () => {
    const view = await mountComponent(codeField, { attrs: { kind: "text", length: "5" } });
    await view.act(() => typeInto(input(view), "ab12c"));
    expect(boxes(view)).toEqual(["A", "B", "1", "2", "C"]);
    expect(input(view).getAttribute("inputmode")).toBe("text");
  });

  it("submits the code with its form and holds back a short one when required", async () => {
    const view = await mountComponent(codeField, { attrs: { required: "", length: "4" } });
    expect(view.form?.validity.valid).toBe(false);
    expect(view.form?.validationMessage).toBe("Enter the whole code.");
    await view.act(() => typeInto(input(view), "1234"));
    expect(view.form?.value).toBe("1234");
    expect(view.form?.validity.valid).toBe(true);
  });

  it("says a short code is missing once the visitor leaves it", async () => {
    const view = await mountComponent(codeField, { attrs: { required: "", length: "4" } });
    await view.act(() => typeInto(input(view), "12"));
    await view.act(() => input(view).dispatchEvent(new FocusEvent("blur")));
    expect(view.query("[role=alert]").textContent).toBe("Enter the whole code.");
    expect(input(view).getAttribute("aria-invalid")).toBe("true");
  });

  it("starts with the page's code, and shows the page's error", async () => {
    const view = await mountComponent(codeField, {
      attrs: { value: "4321", length: "4", error: "This code expired." },
    });
    expect(boxes(view)).toEqual(["4", "3", "2", "1"]);
    expect(view.query("[role=alert]").textContent).toBe("This code expired.");
    expect(view.queryAll(".mark")).toHaveLength(0);
  });
});
