import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import cat from "../components/cat/src/index";
import { COATS } from "../shared/cat/coats";
import { TOYS } from "../shared/toys/kinds";

const library = join(import.meta.dirname, "..");
const folders = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const readme = readFileSync(join(library, "README.md"), "utf8");

describe("the library's registry", () => {
  it("lists its one component in its taggor.json under the wc- prefix, with its shared folder", () => {
    const config = JSON.parse(readFileSync(join(library, "taggor.json"), "utf8")) as {
      group: string;
      components: { name: string; path: string }[];
      shared: { name: string; path: string }[];
    };
    expect(config.group).toBe("wandercat");
    expect(config.components).toEqual([{ name: "wc-cat", path: "components/cat" }]);
    expect(folders).toEqual(["cat"]);
    expect(config.shared).toEqual([{ name: "wandercat", path: "shared" }]);
  });

  it("names each component after its folder, and gives it messages in English and Portuguese", () => {
    for (const name of folders) {
      const source = readFileSync(join(library, "components", name, "src", "index.tsx"), "utf8");
      expect(source).toContain(`name: "wc-${name}"`);
      expect(source).toContain(`tag: "wc-${name}"`);
      const messages = (language: string) =>
        Object.keys(
          JSON.parse(
            readFileSync(
              join(library, "components", name, "src", "messages", `${language}.json`),
              "utf8",
            ),
          ) as object,
        ).sort();
      expect(messages("pt-BR")).toEqual(messages("en"));
    }
  });
});

describe("the README", () => {
  it("lists every component", () => {
    for (const name of folders) expect(readme).toContain(`\`wc-${name}\``);
  });

  it("names every coat and every toy", () => {
    for (const coat of COATS) expect(readme).toContain(`\`${coat.name}\``);
    for (const toy of TOYS) expect(readme).toContain(toy.name);
  });
});

describe("the declarations", () => {
  it("keep every prop description within the platform's 300 characters", () => {
    for (const component of [cat]) {
      const props = component.manifest.props as Record<string, { description?: string }>;
      for (const [name, declaration] of Object.entries(props)) {
        expect(declaration.description?.length ?? 0, `${name}`).toBeLessThanOrEqual(300);
      }
    }
  });
});
