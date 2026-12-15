/**
 * The Docs tab of the demo is written by hand, beside each example: this keeps it the same as what
 * the component declares, so the page never documents a prop, a value or an event that is not there.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const LIBRARY = join(import.meta.dirname, "..");
/** The folder name of every component, in order. */
const NAMES = readdirSync(join(LIBRARY, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .filter((entry) => existsSync(join(LIBRARY, "components", entry.name, "src", "index.tsx")))
  .map((entry) => entry.name)
  .sort();
const load = async (name: string) =>
  (await import(`../components/${name}/src/index.tsx`)) as { default: Definition };

type Fields = Record<string, unknown>;
type Field = {
  values?: readonly string[];
  default?: unknown;
  fields?: Fields;
  items?: { fields?: Fields };
};
type Definition = {
  manifest: {
    props: Record<string, Field>;
    events?: Record<string, { detail?: { fields?: Fields } }>;
    methods?: Record<string, { args?: Fields }>;
    slots?: Fields;
    parts?: Fields;
    cssVars?: Fields;
    data?: { collections?: Record<string, { fields: Fields }> };
  };
};

const page = new DOMParser().parseFromString(
  readFileSync(join(LIBRARY, "demo.html"), "utf8"),
  "text/html",
);
/** Each example that has its docs written, by component folder name. */
const documented = [...page.querySelectorAll("section.piece")].flatMap((section) => {
  const template = section.querySelector<HTMLTemplateElement>("template.docs");
  return template === null ? [] : [[section.id, template.content] as const];
});

const attribute = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const listed = (docs: ParentNode, key: string) =>
  [...docs.querySelectorAll(`[data-${key}]`)].map((row) => row.getAttribute(`data-${key}`));
/** The fields written under one row of the docs (`[data-prop="plans"]`). */
const fieldsOf = (docs: DocumentFragment, row: string) => {
  const found = docs.querySelector(row);
  return found === null ? [] : listed(found, "field");
};

describe("the Docs tab of the demo", () => {
  it("documents every component", () => {
    expect(documented.map(([name]) => name).sort()).toEqual([...NAMES]);
  });

  it.each(documented)("lists what mm-%s declares, in its order", async (name, docs) => {
    const { manifest } = (await load(name)).default;
    expect(listed(docs, "prop")).toEqual(Object.keys(manifest.props).map(attribute));
    expect(listed(docs, "event")).toEqual(Object.keys(manifest.events ?? {}));
    expect(listed(docs, "method")).toEqual(Object.keys(manifest.methods ?? {}));
    expect(listed(docs, "slot")).toEqual(Object.keys(manifest.slots ?? {}));
    expect(listed(docs, "part")).toEqual(Object.keys(manifest.parts ?? {}));
    expect(listed(docs, "css-var")).toEqual(Object.keys(manifest.cssVars ?? {}));
    expect(listed(docs, "collection")).toEqual(Object.keys(manifest.data?.collections ?? {}));
  });

  it.each(documented)(
    "gives the fields of every list, object and detail of mm-%s",
    async (name, docs) => {
      const { manifest } = (await load(name)).default;
      const keysOf = (fields: Fields | undefined) => Object.keys(fields ?? {});
      for (const [prop, field] of Object.entries(manifest.props)) {
        if (prop === "texts") continue;
        expect([prop, fieldsOf(docs, `[data-prop="${attribute(prop)}"]`)]).toEqual([
          prop,
          keysOf(field.fields ?? field.items?.fields),
        ]);
      }
      for (const [event, declared] of Object.entries(manifest.events ?? {})) {
        expect([event, fieldsOf(docs, `[data-event="${event}"]`)]).toEqual([
          event,
          keysOf(declared.detail?.fields),
        ]);
      }
      for (const [method, declared] of Object.entries(manifest.methods ?? {})) {
        expect([method, fieldsOf(docs, `[data-method="${method}"]`)]).toEqual([
          method,
          keysOf(declared.args),
        ]);
      }
      for (const [collection, declared] of Object.entries(manifest.data?.collections ?? {})) {
        expect([collection, fieldsOf(docs, `[data-collection="${collection}"]`)]).toEqual([
          collection,
          keysOf(declared.fields),
        ]);
      }
    },
  );

  it.each(documented)("gives every value and default of mm-%s", async (name, docs) => {
    const { manifest } = (await load(name)).default;
    for (const [prop, field] of Object.entries(manifest.props)) {
      const row = docs.querySelector(`[data-prop="${attribute(prop)}"]`);
      const values = [...(row?.querySelectorAll(".doc-values li") ?? [])];
      expect([prop, values.map((value) => value.textContent)]).toEqual([prop, field.values ?? []]);
      if (field.values !== undefined) {
        const marked = values.filter((value) => value.classList.contains("is-default"));
        expect([prop, marked.map((value) => value.textContent)]).toEqual([
          prop,
          field.default === undefined ? [] : [field.default],
        ]);
      }
    }
  });

  it.each(documented)("gives the texts of mm-%s with their English wording", (name, docs) => {
    const file = join(LIBRARY, "components", name, "src/messages/en.json");
    const english = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, string | Record<string, string>>)
      : {};
    const keys = [...docs.querySelectorAll("[data-text]")];
    expect(keys.map((key) => key.getAttribute("data-text"))).toEqual(Object.keys(english));
    for (const key of keys) {
      // A text with plural forms shows the form that stands for any number.
      const text = english[key.getAttribute("data-text") ?? ""];
      // HTML drops the spaces at the ends, so they are compared without them.
      expect(key.querySelector("dd")?.textContent?.trim()).toBe(
        (typeof text === "string" ? text : text?.other)?.trim(),
      );
    }
  });
});
