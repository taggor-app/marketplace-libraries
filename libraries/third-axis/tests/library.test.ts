import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import threeDfy from "../components/3dfy/src/index";
import { TA_RELIEFS, TA_RELIEF_ATTRIBUTE } from "../shared/dom/survey";
import { TA_MATERIALS } from "../shared/math/material";
import { TA_MOTIONS, TA_VIEWS } from "../shared/math/views";

const library = join(import.meta.dirname, "..");
const folders = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const readme = readFileSync(join(library, "README.md"), "utf8");

/** Every source file of a folder, tests left out. */
const sourcesOf = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourcesOf(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });

describe("the library's registry", () => {
  it("lists every component in its own taggor.json under the ta- prefix, with its shared folder", () => {
    const own = JSON.parse(readFileSync(join(library, "taggor.json"), "utf8")) as {
      group: string;
      components: { name: string; path: string }[];
      shared: { name: string; path: string }[];
    };
    expect(own.group).toBe("third axis");
    expect(own.components).toEqual(
      [...folders].sort().map((name) => ({ name: `ta-${name}`, path: `components/${name}` })),
    );
    expect(own.shared).toEqual([{ name: "third-axis", path: "shared" }]);
  });

  it("is included by the repository's taggor.json and listed nowhere else there", () => {
    const root = JSON.parse(readFileSync(join(library, "..", "..", "taggor.json"), "utf8")) as {
      include?: string[];
      components: { path: string }[];
      shared: { path: string }[];
    };
    expect(root.include).toContain("libraries/third-axis");
    const listed = [...root.components, ...root.shared].filter((entry) =>
      entry.path.startsWith("libraries/third-axis/"),
    );
    expect(listed).toEqual([]);
  });

  it("names each component after its folder, with a preview", () => {
    for (const name of folders) {
      const folder = join(library, "components", name);
      const source = readFileSync(join(folder, "src", "index.tsx"), "utf8");
      expect(source).toContain(`name: "ta-${name}"`);
      expect(source).toContain(`tag: "ta-${name}"`);
      expect(existsSync(join(folder, "preview.json"))).toBe(true);
    }
  });
});

describe("the shared folder", () => {
  it("is one module: no two of its files export the same name", () => {
    const seen = new Map<string, string>();
    for (const file of sourcesOf(join(library, "shared"))) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(
        /^export (?:const|class|interface|type|function) (\w+)/gm,
      )) {
        const name = match[1] ?? "";
        expect(seen.get(name), `${name} in ${file}`).toBeUndefined();
        seen.set(name, file);
      }
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it("needs no package of its own", () => {
    expect(existsSync(join(library, "shared", "package.json"))).toBe(false);
    for (const file of sourcesOf(join(library, "shared"))) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(/from "([^"]+)"/g)) {
        expect(match[1]?.startsWith("."), `${match[1] ?? ""} in ${file}`).toBe(true);
      }
    }
  });
});

describe("the component's declaration", () => {
  // Taggor's limits (its contract's MANIFEST_LIMITS): descriptions built from lists in code are
  // only as long as the lists make them, so they are checked here.
  const MEMBER_DESCRIPTION = 300;
  const COMPONENT_DESCRIPTION = 500;
  const manifest = threeDfy.manifest as unknown as {
    description: string;
    props: Record<string, { description?: string; default?: unknown }>;
    slots: Record<string, { description?: string }>;
    events: Record<string, { description?: string }>;
  };

  it("keeps every description within what Taggor publishes", () => {
    expect(manifest.description.length).toBeLessThanOrEqual(COMPONENT_DESCRIPTION);
    const groups: Record<string, { description?: string }>[] = [
      manifest.props,
      manifest.slots,
      manifest.events,
    ];
    for (const group of groups) {
      for (const [member, declared] of Object.entries(group)) {
        expect(declared.description?.length ?? 0, member).toBeLessThanOrEqual(MEMBER_DESCRIPTION);
        expect(declared.description?.length ?? 0, member).toBeGreaterThan(0);
      }
    }
  });

  it("stays a small API: six props, each with a sensible default", () => {
    expect(Object.keys(manifest.props)).toEqual([
      "view",
      "motion",
      "thickness",
      "material",
      "relief",
      "shadow",
    ]);
    expect(manifest.props.view?.default).toBe("bottom");
    for (const declared of Object.values(manifest.props)) {
      expect(declared.default).toBeDefined();
    }
  });
});

describe("the README", () => {
  it("lists the component and every view, motion, material and kind of relief", () => {
    for (const name of folders) expect(readme).toContain(`\`ta-${name}\``);
    for (const word of [...TA_VIEWS, ...TA_MOTIONS, ...TA_MATERIALS, ...TA_RELIEFS]) {
      expect(readme, word).toContain(`\`${word}\``);
    }
    expect(readme).toContain(TA_RELIEF_ATTRIBUTE);
  });
});
