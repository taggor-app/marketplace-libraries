import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const library = join(import.meta.dirname, "..");
const folders = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe("the library's registry", () => {
  it("lists every component in its own taggor.json, under the fl- prefix", () => {
    const config = JSON.parse(readFileSync(join(library, "taggor.json"), "utf8")) as {
      components: { name: string; path: string }[];
    };
    expect(config.components).toEqual(
      [...folders].sort().map((name) => ({ name: `fl-${name}`, path: `components/${name}` })),
    );
  });

  it("is included by the repository's taggor.json, with its shared folder", () => {
    const root = JSON.parse(readFileSync(join(library, "..", "..", "taggor.json"), "utf8")) as {
      include?: string[];
      components: { path: string }[];
      shared: { path: string }[];
    };
    expect(root.include).toContain("libraries/frosted-ledger");
    const listed = [...root.components, ...root.shared].filter((entry) =>
      entry.path.startsWith("libraries/frosted-ledger/"),
    );
    expect(listed).toEqual([]);
    const own = JSON.parse(readFileSync(join(library, "taggor.json"), "utf8")) as {
      shared: { name: string; path: string }[];
    };
    expect(own.shared).toEqual([{ name: "frosted-ledger", path: "shared" }]);
  });

  it("names each component after its folder", () => {
    for (const name of folders) {
      const source = readFileSync(join(library, "components", name, "src", "index.tsx"), "utf8");
      expect(source).toContain(`name: "fl-${name}"`);
      expect(source).toContain(`tag: "fl-${name}"`);
    }
  });

  it("draws no other component: every piece stands alone", () => {
    const drawing = folders.filter((name) => {
      const source = readFileSync(join(library, "components", name, "src", "index.tsx"), "utf8");
      const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      return /<fl-[a-z-]+/.test(code);
    });
    expect(drawing).toEqual([]);
  });
});
