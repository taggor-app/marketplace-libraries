/**
 * The `change` event hands the page the files themselves. A `File` only survives the runtime's
 * `structuredClone` in a browser (happy-dom's `File` becomes plain data in Node), so these tests run
 * in Chromium.
 */
import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { registerChildren } from "#test/children";
import iconButton from "../../../pieces/icon-button/src/index";
import fileDrop from "../src/index";

beforeAll(() => registerChildren(iconButton));
afterEach(cleanup);

type View = Awaited<ReturnType<typeof mountComponent<typeof fileDrop>>>;
type Detail = { files: File[]; count: number; size: number };

/** Hands files to the field as the device's picker would. */
const choose = (view: View, ...files: File[]) => {
  const input = view.query("input") as HTMLInputElement;
  const list = new DataTransfer();
  for (const file of files) list.items.add(file);
  input.files = list.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
};

describe("nd-file-drop in a browser", () => {
  it("hands the page the chosen file, ready to read or preview", async () => {
    const view = await mountComponent(fileDrop);
    const notes = new File(["hello"], "notes.txt", {
      type: "text/plain",
      lastModified: 1700000000000,
    });
    await view.act(() => choose(view, notes));
    const detail = view.expectEvent("change") as Detail;
    expect(detail).toMatchObject({ count: 1, size: 5 });
    const [file] = detail.files;
    expect(file).toBeInstanceOf(File);
    expect(file?.name).toBe("notes.txt");
    expect(file?.type).toBe("text/plain");
    expect(file?.lastModified).toBe(1700000000000);
    expect(await file?.text()).toBe("hello");
  });

  it("lets the page write its own fields on the file, as upload libraries do", async () => {
    const view = await mountComponent(fileDrop);
    await view.act(() => choose(view, new File(["x"], "a.txt")));
    const [file] = (view.expectEvent("change") as Detail).files;
    expect(Object.isFrozen(file)).toBe(false);
    Object.assign(file ?? {}, { status: "queued" });
    expect((file as File & { status?: string }).status).toBe("queued");
  });

  it("hands every file of a field that holds several", async () => {
    const view = await mountComponent(fileDrop, { attrs: { "max-files": "3" } });
    await view.act(() => choose(view, new File(["a"], "a.txt"), new File(["bb"], "b.txt")));
    const detail = view.expectEvent("change") as Detail;
    expect(detail.files.map((file) => file.name)).toEqual(["a.txt", "b.txt"]);
    expect(detail).toMatchObject({ count: 2, size: 3 });
  });
});
