import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { COMPONENTS, GROUPS, LIBRARY as library, NAMES, pathOf } from "./components";

const folders = NAMES;

describe("the library's registry", () => {
  it("types every component's tag in tags.ts", () => {
    const tags = readFileSync(join(library, "tags.ts"), "utf8").replace(/\s+/g, "");
    const missing = COMPONENTS.filter(
      ({ name, group }) =>
        !tags.includes(`"nd-${name}":Tag<typeofimport("./${group}/${name}/src/index").default>`),
    ).map(({ name }) => name);
    expect(missing).toEqual([]);
  });

  it("lists every component in the taggor.json of its folder, under the nd- prefix", () => {
    for (const group of GROUPS) {
      const config = JSON.parse(readFileSync(join(library, group, "taggor.json"), "utf8")) as {
        components: { name: string; path: string }[];
      };
      expect(config.components).toEqual(
        COMPONENTS.filter((entry) => entry.group === group).map(({ name }) => ({
          name: `nd-${name}`,
          path: name,
        })),
      );
    }
  });

  it("is included by the repository's taggor.json, with its shared folder", () => {
    const root = JSON.parse(readFileSync(join(library, "..", "..", "taggor.json"), "utf8")) as {
      include?: string[];
      components: { path: string }[];
      shared: { path: string }[];
    };
    expect(root.include).toContain("libraries/night-drive");
    const listed = [...root.components, ...root.shared].filter((entry) =>
      entry.path.startsWith("libraries/night-drive/"),
    );
    expect(listed).toEqual([]);
    const own = JSON.parse(readFileSync(join(library, "taggor.json"), "utf8")) as {
      shared: { name: string; path: string }[];
    };
    expect(own.shared).toEqual([{ name: "night-drive", path: "shared" }]);
  });

  it("names each component after its folder", () => {
    for (const name of folders) {
      const source = readFileSync(pathOf(name, "src", "index.tsx"), "utf8");
      expect(source).toContain(`name: "nd-${name}"`);
      expect(source).toContain(`tag: "nd-${name}"`);
    }
  });

  it("passes every child's parts on to the page with exportparts", () => {
    const missing: string[] = [];
    for (const name of folders) {
      const source = readFileSync(pathOf(name, "src", "index.tsx"), "utf8");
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
