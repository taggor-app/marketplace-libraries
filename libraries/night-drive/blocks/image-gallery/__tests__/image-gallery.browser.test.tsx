/**
 * The open picture fits the screen whole, in its own shape. Only a browser lays it out, so this
 * runs in Chromium.
 */
import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { registerChildren } from "#test/children";
import iconButton from "../../../pieces/icon-button/src/index";
import imageGallery from "../src/index";

beforeAll(() => registerChildren(iconButton));
afterEach(cleanup);

/** A drawn picture of the given shape, with no size of its own (only a view box). */
const picture = (width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(width)} ${String(height)}"><rect width="${String(width)}" height="${String(height)}" fill="tan"/></svg>`,
  )}`;

describe("nd-image-gallery in a browser", () => {
  it.each([
    ["a tall picture", 400, 520],
    ["a wide picture", 1600, 600],
  ])("opens %s whole, in its own shape, inside the screen", async (_name, width, height) => {
    const view = await mountComponent(imageGallery, {
      props: { images: [{ image: picture(width, height), alt: "A picture" }] },
    });
    await view.act(() => (view.query("button.thumb") as HTMLButtonElement).click());
    const big = view.query(".big") as HTMLImageElement;
    await big.decode();
    const shown = big.getBoundingClientRect();
    const stage = view.query(".stage").getBoundingClientRect();
    expect(shown.width / shown.height).toBeCloseTo(width / height, 1);
    expect(shown.height).toBeLessThanOrEqual(stage.height + 1);
    expect(shown.width).toBeLessThanOrEqual(stage.width + 1);
  });
});
