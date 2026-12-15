import { describe, expect, it } from "vitest";

import { PHASES } from "../src/press";

describe("PHASES", () => {
  it("rests, works and ends, in that order", () => {
    expect(PHASES).toEqual(["idle", "busy", "done"]);
  });
});
