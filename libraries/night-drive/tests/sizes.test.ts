import { describe, expect, it } from "vitest";

import { SIZES } from "../shared/sizes";
import { NAMES, load } from "./components";

const names = NAMES;

type Definition = {
  manifest: {
    props: Record<string, { values?: readonly string[]; default?: unknown } | undefined>;
  };
};

describe("every component", () => {
  it.each(names)("%s takes the library's size scale, if it has a size", async (name) => {
    const module = (await load(name)) as {
      default: Definition;
    };
    const size = module.default.manifest.props.size;
    if (size === undefined) return;
    // The same five steps everywhere, so `lg` means one thing across the library.
    expect(size.values).toEqual([...SIZES]);
    expect(size.default).toBe("md");
  });
});
