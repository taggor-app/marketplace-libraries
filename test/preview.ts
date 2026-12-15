/**
 * The preview values of a component: what `preview.json` beside it gives the test page of
 * `taggor dev`. Tests that check how a component looks with content mount it with these, the
 * same content a person sees in the preview.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** What a component's `preview.json` holds. */
interface Preview {
  readonly props?: Record<string, unknown>;
  readonly slots?: Record<string, string>;
}

const root = join(import.meta.dirname, "..");

/** What a `taggor.json` holds that tells where components are. */
interface ProjectFile {
  readonly include?: readonly string[];
  readonly components?: readonly { name: string; path: string }[];
}

/**
 * The components a `taggor.json` declares and those of the folders it includes, with their paths
 * from the repository root.
 */
const declared = (folder: string): [string, string][] => {
  const file = JSON.parse(readFileSync(join(root, folder, "taggor.json"), "utf8")) as ProjectFile;
  return [
    ...(file.components ?? []).map((entry): [string, string] => [
      entry.name,
      join(folder, entry.path),
    ]),
    ...(file.include ?? []).flatMap((included) => declared(join(folder, included))),
  ];
};

/** Where each component lives, by tag: the registry `npm run sync` writes. */
const folders = new Map(declared(""));

/**
 * The props a component's preview starts from.
 *
 * @param tag - The component's tag (`nd-accordion-list`), as `taggor.json` lists it.
 * @returns The `props` of its `preview.json`.
 */
export const previewProps = (tag: string): Record<string, never> => {
  const folder = folders.get(tag);
  if (folder === undefined) throw new Error(`${tag} is not in taggor.json (npm run sync)`);
  const file = join(root, folder, "preview.json");
  return ((JSON.parse(readFileSync(file, "utf8")) as Preview).props ?? {}) as Record<string, never>;
};
