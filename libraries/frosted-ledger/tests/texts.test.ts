import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const library = join(import.meta.dirname, "..");
const withMessages = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) => existsSync(join(library, "components", name, "src/messages/en.json")))
  .sort();

type Definition = {
  manifest: { props: Record<string, { fields?: Record<string, unknown> } | undefined> };
};

describe("every component with texts of its own", () => {
  it.each(withMessages)("%s lets a site replace each of its texts with `texts`", async (name) => {
    const module = (await import(`../components/${name}/src/index.tsx`)) as {
      default: Definition;
    };
    const messages = JSON.parse(
      readFileSync(join(library, "components", name, "src/messages/en.json"), "utf8"),
    ) as Record<string, string>;
    const texts = module.default.manifest.props.texts;
    expect(Object.keys(texts?.fields ?? {}).sort()).toEqual(Object.keys(messages).sort());
  });

  it.each(withMessages)("%s has the same texts in every language", (name) => {
    const folder = join(library, "components", name, "src/messages");
    const keys = readdirSync(folder).map((file) =>
      Object.keys(JSON.parse(readFileSync(join(folder, file), "utf8")) as object).sort(),
    );
    for (const other of keys) expect(other).toEqual(keys[0]);
  });

  it.each(withMessages)("%s puts the same values in its texts in every language", (name) => {
    const folder = join(library, "components", name, "src/messages");
    const names = (message: unknown): string[] =>
      [
        ...new Set(
          (typeof message === "string" ? [message] : Object.values(message as object))
            .join(" ")
            .match(/\{\w+\}/g) ?? [],
        ),
      ].sort();
    const catalogs = readdirSync(folder).map(
      (file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as Record<string, unknown>,
    );
    // A site's text is checked against the English placeholders, so every language has the same.
    for (const catalog of catalogs)
      for (const key of Object.keys(catalog))
        expect([key, names(catalog[key])]).toEqual([key, names(catalogs[0]?.[key])]);
  });
});

describe("every component's messages", () => {
  it.each(withMessages)("%s keeps its defaults in texts, never behind a prop", (name) => {
    const messages = JSON.parse(
      readFileSync(join(library, "components", name, "src/messages/en.json"), "utf8"),
    ) as Record<string, string>;
    // Every word a component writes by itself is a text: no prop stands in front of it.
    expect(Object.keys(messages).filter((key) => /^default[A-Z]/.test(key))).toEqual([]);
  });

  it.each(withMessages)("%s holds wording only, never sample content", (name) => {
    const messages = JSON.parse(
      readFileSync(join(library, "components", name, "src/messages/en.json"), "utf8"),
    ) as Record<string, string>;
    // Sample content belongs in preview.json, which no site reads.
    expect(Object.keys(messages).filter((key) => key.startsWith("sample"))).toEqual([]);
  });
});
