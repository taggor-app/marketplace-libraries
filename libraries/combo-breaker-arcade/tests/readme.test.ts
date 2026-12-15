import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const library = join(import.meta.dirname, "..");
const names = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
const readme = readFileSync(join(library, "README.md"), "utf8");

type Definition = { manifest: { title: string; description: string } };

describe("the README", () => {
  it.each(names)("lists cb-%s once, as it describes itself (npm run sync)", async (name) => {
    const module = (await import(`../components/${name}/src/index.tsx`)) as {
      default: Definition;
    };
    const { title, description } = module.default.manifest;
    const rows = readme
      .split("\n")
      .filter((line) => line.startsWith(`| \`cb-${name}\` `))
      .map((line) => line.replace(/ {2,}/g, " "));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(`**${title}.** ${description}`);
  });

  it("gives the number of components the library has", () => {
    expect(readme).toContain(`: ${String(names.length)} components`);
  });
});
