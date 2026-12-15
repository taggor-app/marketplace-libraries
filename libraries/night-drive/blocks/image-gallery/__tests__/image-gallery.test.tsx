import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { child, registerChildren } from "#test/children";
import iconButton from "../../../pieces/icon-button/src/index";
import imageGallery from "../src/index";

beforeAll(() => registerChildren(iconButton));
afterEach(cleanup);

const images = [
  { image: "https://example.com/a.jpg", alt: "A dune", caption: "Late light." },
  { image: "https://example.com/b.jpg" },
  { image: "https://example.com/c.jpg", alt: "A lake" },
];
type View = Awaited<ReturnType<typeof mountComponent<typeof imageGallery>>>;
const viewer = (view: View) => view.query("dialog") as HTMLDialogElement;
const thumbs = (view: View) => view.queryAll("button.thumb");
const step = (view: View, index: number) =>
  child(view.query(".steps"), "nd-icon-button", index).shadowRoot.querySelector("button")?.click();
const key = (view: View, name: string) =>
  viewer(view).dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));

describe("nd-image-gallery", () => {
  it("shows no thumbnail until the page gives pictures", async () => {
    const view = await mountComponent(imageGallery);
    expect(thumbs(view)).toHaveLength(0);
    expect(viewer(view).open).toBe(false);
    expect(view.failures).toHaveLength(0);
  });

  it("is a list of buttons named by their pictures, closed at rest", async () => {
    const view = await mountComponent(imageGallery, { props: { images } });
    expect(thumbs(view).map((thumb) => thumb.getAttribute("aria-label"))).toEqual([
      "A dune",
      "Picture 2 of 3",
      "A lake",
    ]);
    expect(viewer(view).open).toBe(false);
  });

  it("opens a picture large, with its caption and position, and emits select", async () => {
    const view = await mountComponent(imageGallery, { props: { images } });
    await view.act(() => thumbs(view)[0]?.click());
    expect(viewer(view).open).toBe(true);
    expect(viewer(view).getAttribute("aria-label")).toBe("A dune");
    expect(view.query(".big").getAttribute("src")).toBe("https://example.com/a.jpg");
    expect(view.query(".caption").textContent).toBe("Late light.");
    expect(view.query("[role=status]").textContent).toBe("1 of 3");
    expect(view.expectEvent("select")).toEqual({ index: 0 });
  });

  it("opens and closes when the page asks, without a select", async () => {
    const view = await mountComponent(imageGallery, { props: { images } });
    expect(await view.call("open", { index: 2 })).toEqual({ ok: true });
    expect(viewer(view).open).toBe(true);
    expect(view.query(".big").getAttribute("src")).toBe("https://example.com/c.jpg");
    await view.call("close");
    expect(viewer(view).open).toBe(false);
    await view.call("open", { index: 40 });
    expect(view.query(".big").getAttribute("src")).toBe("https://example.com/a.jpg");
    await view.call("close");
    await view.call("open");
    expect(view.query(".big").getAttribute("src")).toBe("https://example.com/a.jpg");
    expect(view.events).toHaveLength(0);
  });

  it("moves with the arrows and the keys, going round at the ends", async () => {
    const view = await mountComponent(imageGallery, { props: { images } });
    await view.act(() => thumbs(view)[0]?.click());
    await view.act(() => step(view, 0));
    expect(view.query("[role=status]").textContent).toBe("3 of 3");
    expect(view.query(".big").classList.contains("back")).toBe(true);
    await view.act(() => key(view, "ArrowRight"));
    expect(view.query("[role=status]").textContent).toBe("1 of 3");
    await view.act(() => key(view, "End"));
    expect(view.query("[role=status]").textContent).toBe("3 of 3");
    expect(view.events.at(-1)).toMatchObject({ name: "select", detail: { index: 2 } });
  });

  it("closes on Escape and on its close control", async () => {
    const view = await mountComponent(imageGallery, { props: { images } });
    await view.act(() => thumbs(view)[1]?.click());
    await view.act(() =>
      viewer(view).dispatchEvent(new Event("cancel", { cancelable: true, bubbles: false })),
    );
    expect(viewer(view).open).toBe(false);
    await view.act(() => thumbs(view)[1]?.click());
    await view.act(() =>
      child(view.shadowRoot, "nd-icon-button.x").shadowRoot.querySelector("button")?.click(),
    );
    expect(viewer(view).open).toBe(false);
  });

  it("shows no arrows for a single picture", async () => {
    const view = await mountComponent(imageGallery, { props: { images: images.slice(0, 1) } });
    await view.act(() => thumbs(view)[0]?.click());
    expect(view.queryAll(".steps")).toHaveLength(0);
  });

  it("keeps each picture's own shape, in columns, until the page asks for one", async () => {
    const view = await mountComponent(imageGallery, { props: { images } });
    expect(view.query(".grid").classList.contains("free")).toBe(true);
    await view.setAttribute("ratio", "16/9");
    expect(view.query(".grid").classList.contains("free")).toBe(false);
    expect(view.query(".grid").style.getPropertyValue("--ratio")).toBe("16 / 9");
    await view.setAttribute("ratio", "wide");
    expect(view.query(".grid").classList.contains("free")).toBe(true);
  });
});
