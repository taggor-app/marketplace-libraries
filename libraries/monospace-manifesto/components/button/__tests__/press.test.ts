import { describe, expect, it } from "vitest";

import { PHASES } from "../src/press";

describe("PHASES", () => {
  it("lists what the button can show, at rest first", () => {
    expect(PHASES).toEqual(["idle", "busy", "done"]);
  });
});
