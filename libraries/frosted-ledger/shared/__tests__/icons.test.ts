import { describe, expect, it } from "vitest";

import { ICON_NAMES, ICON_PATHS } from "../icons";

/** A path that starts with a move and holds only path commands and numbers. */
const PATH = /^M[\d\s.,a-zA-Z-]+$/;

describe("the icon set", () => {
  it("lists every icon by name", () => {
    expect(ICON_NAMES).toEqual(Object.keys(ICON_PATHS));
    expect(ICON_NAMES.length).toBeLessThanOrEqual(49);
  });

  it("holds only well-formed paths", () => {
    for (const path of Object.values(ICON_PATHS)) expect(path).toMatch(PATH);
  });
});
