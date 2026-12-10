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
/** Where each component lives, by tag: the registry `npm run sync` writes. */
const folders = new Map(
  (
    JSON.parse(readFileSync(join(root, "taggor.json"), "utf8")) as {
      components: { name: string; path: string }[];
    }
  ).components.map((entry) => [entry.name, entry.path]),
);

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
