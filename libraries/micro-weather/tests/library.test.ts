import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import rain from "../components/rain/src/index";
import snow from "../components/snow/src/index";
import { PHENOMENA } from "../shared/weather/settings";

const library = join(import.meta.dirname, "..");
const folders = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const readme = readFileSync(join(library, "README.md"), "utf8");
const components = { snow, rain };

describe("the library's registry", () => {
  it("lists every component in its own taggor.json under the mw- prefix, with its shared folder", () => {
    const own = JSON.parse(readFileSync(join(library, "taggor.json"), "utf8")) as {
      group: string;
      components: { name: string; path: string }[];
      shared: { name: string; path: string }[];
    };
    expect(own.group).toBe("micro weather");
    expect(own.components).toEqual(
      [...folders].sort().map((name) => ({ name: `mw-${name}`, path: `components/${name}` })),
    );
    expect(own.shared).toEqual([{ name: "micro-weather", path: "shared" }]);
  });

  it("is included by the repository's taggor.json and listed nowhere else there", () => {
    const root = JSON.parse(readFileSync(join(library, "..", "..", "taggor.json"), "utf8")) as {
      include?: string[];
      components: { path: string }[];
      shared: { path: string }[];
    };
    expect(root.include).toContain("libraries/micro-weather");
    const listed = [...root.components, ...root.shared].filter((entry) =>
      entry.path.startsWith("libraries/micro-weather/"),
    );
    expect(listed).toEqual([]);
  });

  it("has one component for each phenomenon, and nothing else", () => {
    expect(folders.sort()).toEqual([...PHENOMENA].sort());
  });

  it("names each component after its folder, and gives it messages in English and Portuguese", () => {
    for (const name of folders) {
      const source = readFileSync(join(library, "components", name, "src", "index.tsx"), "utf8");
      expect(source).toContain(`name: "mw-${name}"`);
      expect(source).toContain(`tag: "mw-${name}"`);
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

describe("the declarations", () => {
  it("keep every prop description within the platform's 300 characters", () => {
    for (const component of Object.values(components)) {
      const props = component.manifest.props as Record<string, { description?: string }>;
      for (const [name, declaration] of Object.entries(props)) {
        expect(declaration.description?.length ?? 0, `${name}`).toBeLessThanOrEqual(300);
      }
    }
  });

  it("never name a prop as CONTRIBUTING forbids", () => {
    for (const component of Object.values(components)) {
      for (const name of Object.keys(component.manifest.props ?? {})) {
        expect(["name", "value", "type", "href", "src", "title"]).not.toContain(name);
      }
    }
  });

  it("give each component a preview that names only its own props, with valid values", () => {
    for (const [name, component] of Object.entries(components)) {
      const preview = JSON.parse(
        readFileSync(join(library, "components", name, "preview.json"), "utf8"),
      ) as { props?: Record<string, unknown> };
      const props = component.manifest.props as Record<
        string,
        { type: string; values?: readonly string[]; min?: number; max?: number }
      >;
      for (const [key, value] of Object.entries(preview.props ?? {})) {
        const declaration = props[key];
        expect(declaration, `${name}.${key}`).toBeDefined();
        if (declaration?.type === "enum") expect(declaration.values).toContain(value);
        if (declaration?.type === "number") {
          expect(value as number).toBeGreaterThanOrEqual(declaration.min ?? -Infinity);
          expect(value as number).toBeLessThanOrEqual(declaration.max ?? Infinity);
        }
      }
    }
  });
});

describe("each component on its own", () => {
  it("has its own wind, gusts, switch and color, with the same defaults", () => {
    for (const component of Object.values(components)) {
      const props = component.manifest.props as Record<string, { type: string; default?: unknown }>;
      expect(props.wind?.default).toBe(0);
      expect(props.gusts?.default).toBe("on");
      expect(props.enabled?.default).toBe("on");
      expect(props.color?.type).toBe("color");
      expect(props.color?.default).toBeUndefined();
      expect(props.schedule).toBeUndefined();
    }
  });
});

describe("the README", () => {
  it("lists every component", () => {
    for (const name of folders) expect(readme).toContain(`\`mw-${name}\``);
  });

  it("documents every prop of every component", () => {
    for (const component of Object.values(components)) {
      for (const name of Object.keys(component.manifest.props ?? {})) {
        const attribute = name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        expect(readme, `${component.manifest.tag} ${name}`).toContain(`\`${attribute}\``);
      }
    }
  });
});
