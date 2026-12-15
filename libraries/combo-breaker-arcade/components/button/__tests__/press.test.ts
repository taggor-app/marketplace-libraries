import { describe, expect, it } from "vitest";

import { PHASES } from "../src/press";

describe("the phases", () => {
  it("are idle, busy and done, in that order", () => {
    expect(PHASES).toEqual(["idle", "busy", "done"]);
  });
});
