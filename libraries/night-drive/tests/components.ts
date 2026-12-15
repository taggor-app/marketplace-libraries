/**
 * The library's components as they sit on disk: each one in a folder of `pieces/` or `blocks/`
 * (the folders the library's `taggor.json` includes), so the tests find them where the CLI does.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const LIBRARY = join(import.meta.dirname, "..");

/** The folders of the library that hold components, from its `taggor.json`. */
export const GROUPS = (
  JSON.parse(readFileSync(join(LIBRARY, "taggor.json"), "utf8")) as { include: string[] }
).include;

/** One component: its folder name (`button`) and the folder that holds it (`pieces`). */
export interface Component {
  readonly name: string;
  readonly group: string;
}

/** Every component of the library, by name. */
export const COMPONENTS: readonly Component[] = GROUPS.flatMap((group) =>
  readdirSync(join(LIBRARY, group), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .filter((entry) => existsSync(join(LIBRARY, group, entry.name, "src", "index.tsx")))
    .map((entry) => ({ name: entry.name, group })),
).sort((a, b) => (a.name < b.name ? -1 : 1));

/** The folder names of every component, in order. */
export const NAMES = COMPONENTS.map((component) => component.name);

/**
 * Where a component's files are.
 *
 * @param name - The component's folder name (`button`).
 * @param rest - A path inside that folder (`src`, `index.tsx`).
 * @returns The absolute path.
 */
export const pathOf = (name: string, ...rest: string[]): string => {
  const component = COMPONENTS.find((entry) => entry.name === name);
  if (component === undefined) throw new Error(`nd-${name} is not in pieces/ or blocks/`);
  return join(LIBRARY, component.group, name, ...rest);
};

/**
 * Loads a component's module.
 *
 * @param name - The component's folder name (`button`).
 * @returns Its module.
 */
export const load = async <T>(name: string): Promise<T> => {
  const group = COMPONENTS.find((entry) => entry.name === name)?.group ?? "";
  return (await import(`../${group}/${name}/src/index.tsx`)) as T;
};
