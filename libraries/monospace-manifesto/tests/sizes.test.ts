import { readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SIZES } from "../shared/sizes";

const library = join(import.meta.dirname, "..");
const names = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

type Definition = {
  manifest: {
    props: Record<string, { values?: readonly string[]; default?: unknown } | undefined>;
  };
};

describe("every component", () => {
  it.each(names)("%s takes the library's size scale, if it has a size", async (name) => {
    const module = (await import(`../components/${name}/src/index.tsx`)) as {
      default: Definition;
    };
    const size = module.default.manifest.props.size;
    if (size === undefined) return;
    // The same five steps everywhere, so `lg` means one thing across the library.
    expect(size.values).toEqual([...SIZES]);
    expect(size.default).toBe("md");
  });
});
