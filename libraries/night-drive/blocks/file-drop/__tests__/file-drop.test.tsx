import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import iconButton from "../../../pieces/icon-button/src/index";
import fileDrop from "../src/index";

beforeAll(() => registerChildren(iconButton));
afterEach(cleanup);

type View = Awaited<ReturnType<typeof mountComponent<typeof fileDrop>>>;
const file = (name: string, type: string, size = 1200) =>
  new File([new Uint8Array(size)], name, { type });
/** Hands files to the field as the device's picker would. */
const choose = (view: View, ...files: File[]) => {
  const input = view.query("input") as HTMLInputElement;
  Object.defineProperty(input, "files", { value: files, configurable: true });
  input.dispatchEvent(new Event("change", { bubbles: true }));
};

describe("nd-file-drop", () => {
  it("is a file input named by its label and its invitation", async () => {
    const view = await mountComponent(fileDrop, { attrs: { label: "Resume", accept: ".pdf" } });
    const input = view.query("input");
    expect(input.getAttribute("type")).toBe("file");
    expect(input.getAttribute("accept")).toBe(".pdf");
    const name = (input.getAttribute("aria-labelledby") ?? "")
      .split(" ")
      .map((id) => view.query(`#${id}`).textContent);
    expect(name).toEqual(["Resume", "Drop a file here, or choose from your device"]);
    expect(view.query("#fine").textContent).toBe("Up to 10 MB each");
  });

  it("lists a chosen file with its size and submits it", async () => {
    const view = await mountComponent(fileDrop);
    const resume = file("resume.pdf", "application/pdf");
    await view.act(() => choose(view, resume));
    expect(view.query(".name").textContent).toBe("resume.pdf");
    expect(view.query(".size").textContent).toBe("1.2 kB");
    expect(view.form?.value).toBe(resume);
    // The change event that carries the file runs in a browser: file-drop.browser.test.tsx.
    expect(view.query("[role=status]").textContent).toBe("1 file chosen");
  });

  it("swaps the file of a field for one, and removes it from its control", async () => {
    const view = await mountComponent(fileDrop);
    await view.act(() => choose(view, file("a.pdf", "application/pdf")));
    await view.act(() => choose(view, file("b.pdf", "application/pdf")));
    expect(view.queryAll(".name").map((name) => name.textContent)).toEqual(["b.pdf"]);
    const remove = child(view.shadowRoot, "nd-icon-button").shadowRoot.querySelector("button");
    expect(remove?.getAttribute("aria-label")).toBe("Remove b.pdf");
    await view.act(() => remove?.click());
    expect(view.queryAll(".file")).toHaveLength(0);
    expect(view.form?.value).toBeNull();
    expect(view.events.at(-1)).toMatchObject({ detail: { files: [], count: 0, size: 0 } });
  });

  it("holds several files and submits them under the element's name", async () => {
    const view = await mountComponent(fileDrop, { attrs: { "max-files": "3", name: "photos" } });
    await view.act(() => choose(view, file("a.png", "image/png"), file("b.png", "image/png")));
    expect(view.queryAll(".file")).toHaveLength(2);
    const sent = view.form?.value;
    expect(sent instanceof FormData ? sent.getAll("photos") : []).toHaveLength(2);
  });

  it("leaves out a file it does not take, and says why", async () => {
    const view = await mountComponent(fileDrop, { attrs: { accept: ".pdf", "max-size": "0.001" } });
    await view.act(() => choose(view, file("me.png", "image/png")));
    expect(view.query("[role=alert]").textContent).toBe(
      "me.png is not a file type this field takes.",
    );
    await view.act(() => choose(view, file("big.pdf", "application/pdf", 5000)));
    expect(view.query("[role=alert]").textContent).toBe("big.pdf is larger than 1 kB.");
    expect(view.queryAll(".file")).toHaveLength(0);
    expect(view.events).toHaveLength(0);
  });

  it("holds the form back while required and empty, and refuses input while disabled", async () => {
    const view = await mountComponent(fileDrop, { attrs: { required: "", disabled: "" } });
    expect(view.form?.validationMessage).toBe("Add a file to continue.");
    await view.act(() => choose(view, file("a.pdf", "application/pdf")));
    expect(view.queryAll(".file")).toHaveLength(0);
  });
});
