import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { LIBRARY as library, NAMES, load } from "./components";

const names = NAMES;
const readme = readFileSync(join(library, "README.md"), "utf8");
const rootReadme = readFileSync(join(library, "..", "..", "README.md"), "utf8");

type Definition = { manifest: { title: string; description: string } };

describe("the README", () => {
  it.each(names)("lists nd-%s once, as it describes itself (npm run sync)", async (name) => {
    const module = (await load(name)) as {
      default: Definition;
    };
    const { title, description } = module.default.manifest;
    const rows = readme
      .split("\n")
      .filter((line) => line.startsWith(`| \`nd-${name}\` `))
      .map((line) => line.replace(/ {2,}/g, " "));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(`**${title}.** ${description}`);
  });

  it("gives the number of components the library has, here and in the repository's README", () => {
    expect(readme).toContain(`: ${String(names.length)} components`);
    expect(rootReadme).toMatch(new RegExp(`\\| \`nd-\` +\\| ${String(names.length)} +\\|`));
  });
});
