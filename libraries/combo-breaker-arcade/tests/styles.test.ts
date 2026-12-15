import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

type Definition = Parameters<typeof mountComponent>[0];

const library = join(import.meta.dirname, "..");
const folders = readdirSync(join(library, "components"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

afterEach(cleanup);

/** Every class name a stylesheet text has a rule for. */
const styled = (root: ShadowRoot): Set<string> => {
  const text = Array.from(root.adoptedStyleSheets, (sheet) =>
    Array.from(sheet.cssRules, (rule) => rule.cssText).join("\n"),
  ).join("\n");
  return new Set(Array.from(text.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g), (match) => match[1] ?? ""));
};

/** Every class name on an element of the component's own view. */
const drawn = (root: ShadowRoot): Set<string> =>
  new Set(
    Array.from(root.querySelectorAll("[class]")).flatMap((element) =>
      Array.from(element.classList),
    ),
  );

describe("every component, as it mounts with no props", () => {
  it.each(folders)("%s renders without failing, and styles every class it draws", async (name) => {
    const module = (await import(`../components/${name}/src/index.tsx`)) as { default: Definition };
    const view = await mountComponent(module.default);
    expect(view.failures).toEqual([]);
    expect(view.warnings).toEqual([]);

    const rules = styled(view.shadowRoot);
    const unstyled = Array.from(drawn(view.shadowRoot)).filter((token) => !rules.has(token));
    // A class in the markup with no rule is a rename that reached one side only.
    expect(unstyled).toEqual([]);
  });
});

/** What a component's preview.json holds. */
type Preview = {
  props?: Record<string, never>;
  slots?: Record<string, string>;
  cssVars?: Record<string, string>;
};
type Declared = {
  manifest: {
    props?: Record<string, unknown>;
    slots?: Record<string, unknown>;
    cssVars?: Record<string, unknown>;
  };
};

describe("every component, as its preview shows it", () => {
  it.each(folders)(
    "%s has a preview that names only what it declares, and renders it without warnings",
    async (name) => {
      const module = (await import(`../components/${name}/src/index.tsx`)) as {
        default: Definition & Declared;
      };
      const preview = JSON.parse(
        readFileSync(join(library, "components", name, "preview.json"), "utf8"),
      ) as Preview;
      const { manifest } = module.default;
      const undeclared = [
        ...Object.keys(preview.props ?? {}).filter((key) => !(key in (manifest.props ?? {}))),
        ...Object.keys(preview.slots ?? {}).filter((key) => !(key in (manifest.slots ?? {}))),
        ...Object.keys(preview.cssVars ?? {}).filter((key) => !(key in (manifest.cssVars ?? {}))),
      ];
      expect(undeclared).toEqual([]);

      const view = await mountComponent(module.default, { props: preview.props ?? {} });
      // A refused value would show as a warning: the preview would quietly fall back.
      expect(view.failures).toEqual([]);
      expect(view.warnings).toEqual([]);
      const rules = styled(view.shadowRoot);
      expect(Array.from(drawn(view.shadowRoot)).filter((token) => !rules.has(token))).toEqual([]);
    },
  );
});
