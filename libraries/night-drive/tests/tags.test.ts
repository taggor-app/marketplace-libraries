import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const library = join(import.meta.dirname, "..");
const folders = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe("the library's registry", () => {
  it("types every component's tag in tags.ts", () => {
    const tags = readFileSync(join(library, "tags.ts"), "utf8").replace(/\s+/g, "");
    const missing = folders.filter(
      (name) =>
        !tags.includes(`"nd-${name}":Tag<typeofimport("./components/${name}/src/index").default>`),
    );
    expect(missing).toEqual([]);
  });

  it("lists every component in taggor.json, under the nd- prefix", () => {
    const config = JSON.parse(readFileSync(join(library, "..", "..", "taggor.json"), "utf8")) as {
      components: { name: string; path: string }[];
    };
    const listed = config.components.filter((entry) =>
      entry.path.startsWith("libraries/night-drive/"),
    );
    expect(listed.map((entry) => entry.name).sort()).toEqual(
      folders.map((name) => `nd-${name}`).sort(),
    );
  });

  it("names each component after its folder", () => {
    for (const name of folders) {
      const source = readFileSync(join(library, "components", name, "src", "index.tsx"), "utf8");
      expect(source).toContain(`name: "nd-${name}"`);
      expect(source).toContain(`tag: "nd-${name}"`);
    }
  });

  it("passes every child's parts on to the page with exportparts", () => {
    const missing: string[] = [];
    for (const name of folders) {
      const source = readFileSync(join(library, "components", name, "src", "index.tsx"), "utf8");
      // Code only: a tag written in a comment is an example, not a child.
      const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      for (const match of code.matchAll(/<(nd-[a-z-]+)(\s+)(\S+)/g)) {
        if (!match[3]?.startsWith(`exportparts={EXPORT_PARTS["${match[1] ?? ""}"]}`))
          missing.push(`${name}: <${match[1] ?? ""}>`);
      }
    }
    expect(missing).toEqual([]);
  });
});
