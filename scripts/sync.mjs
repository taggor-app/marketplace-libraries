/**
 * Registers the components found on disk, so adding one is creating its folder. A library (a
 * folder of `libraries/`) keeps its components in one of two layouts:
 *
 * - flat: each `<library>/components/<name>/src/index.tsx` is an entry of the root `taggor.json`,
 *   `{ name: "<prefix>-<name>", path: "libraries/<library>/components/<name>" }`, and its shared
 *   folder is listed there too;
 * - grouped: the library has a `taggor.json` of its own, which names its `group` and shared folder,
 *   and the root `taggor.json` only includes the library. Without `include`, that file lists the
 *   library's components: `components/<name>` as `{ name: "<prefix>-<name>", path:
 *   "components/<name>" }`. With `include` (`pieces`, `blocks`), each of those folders has a
 *   `taggor.json` with its `group`, and its components are its subfolders: `pieces/<name>` is listed
 *   there as `{ name: "<prefix>-<name>", path: "<name>" }`. In a library with `pieces/` and
 *   `blocks/`, a piece is a component another one draws and a block is one that nothing draws; a
 *   component in the wrong one stops the sync.
 *
 * Every component also becomes:
 *
 * - a line of `<library>/tags.ts`, which types the tag for the parents that draw it, and a line of
 *   `<library>/shared/parts.ts`: the `exportparts` a parent writes on its tag (only in a library
 *   that keeps a `tags.ts`: one whose components draw each other);
 * - a row of a table of `<library>/README.md`, from the component's `title` and `description`:
 *   "Pieces" (drawn by another component), "Blocks built from pieces" (drawing others, with what
 *   they draw) or "Blocks in one piece" (neither).
 *
 * Every file it writes goes through prettier. Run it with `npm run sync`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import * as prettier from "prettier";

/** Each library (its folder in `libraries/`) and the tag prefix of its components. */
const LIBRARIES = {
  "night-drive": "nd",
  wandercat: "wc",
  "monospace-manifesto": "mm",
  "combo-breaker-arcade": "cb",
  "frosted-ledger": "fl",
  "micro-weather": "mw",
  "third-axis": "ta",
};

const root = join(import.meta.dirname, "..");
/** Where a library's files are, and how `taggor.json` names that place. */
const at = (library, ...rest) => join(root, "libraries", library, ...rest);
const pathOf = (library, ...rest) => ["libraries", library, ...rest].join("/");

/** Every file written, to format at the end. */
const written = [];
const write = (target, content) => {
  writeFileSync(target, content);
  written.push(target);
};
const readJson = (target) => JSON.parse(readFileSync(target, "utf8"));
const writeJson = (target, value) => write(target, `${JSON.stringify(value, null, 2)}\n`);

/** Whether a library keeps a `taggor.json` of its own (the grouped layout). */
const grouped = (library) => existsSync(at(library, "taggor.json"));

/** The folders of a library that hold components: `components`, or what its `taggor.json` includes. */
const groupFoldersOf = (library) =>
  (grouped(library) ? readJson(at(library, "taggor.json")).include : undefined) ?? ["components"];

/** The component folders found in one folder of a library, in order. */
const namesIn = (library, folder) =>
  readdirSync(at(library, folder), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(at(library, folder, name, "src", "index.tsx")))
    .sort();

/** Each component of a library and its folder, relative to the library (`pieces/button`). */
const foldersOf = (library) => {
  const folders = new Map();
  for (const folder of groupFoldersOf(library)) {
    for (const name of namesIn(library, folder)) {
      if (folders.has(name)) {
        throw new Error(`${library}: ${name} is in both ${folders.get(name)} and ${folder}`);
      }
      folders.set(name, `${folder}/${name}`);
    }
  }
  return new Map([...folders].sort(([a], [b]) => (a < b ? -1 : 1)));
};
const componentsOf = (library) => [...foldersOf(library).keys()];
/** Where a component's files are. */
const sourceOf = (library, name) => at(library, foldersOf(library).get(name), "src", "index.tsx");

const file = join(root, "taggor.json");
const config = readJson(file);
const flat = Object.entries(LIBRARIES).filter(([library]) => !grouped(library));
const nested = Object.keys(LIBRARIES).filter(grouped);
const { $schema, workspace } = config;
writeJson(file, {
  $schema,
  ...(workspace === undefined ? {} : { workspace }),
  ...(nested.length === 0 ? {} : { include: nested.map((library) => pathOf(library)) }),
  components: flat.flatMap(([library, prefix]) =>
    componentsOf(library).map((name) => ({
      name: `${prefix}-${name}`,
      path: pathOf(library, "components", name),
    })),
  ),
  shared: flat.map(([library]) => ({ name: library, path: pathOf(library, "shared") })),
});

// A grouped library: its own `taggor.json`, or that of each folder it includes, lists the components.
for (const library of nested) {
  const prefix = LIBRARIES[library];
  const libraryFile = at(library, "taggor.json");
  const libraryConfig = readJson(libraryFile);
  if (libraryConfig.include === undefined) {
    libraryConfig.components = namesIn(library, "components").map((name) => ({
      name: `${prefix}-${name}`,
      path: `components/${name}`,
    }));
    writeJson(libraryFile, libraryConfig);
    continue;
  }
  for (const folder of libraryConfig.include) {
    const target = at(library, folder, "taggor.json");
    const own = readJson(target);
    own.components = namesIn(library, folder).map((name) => ({
      name: `${prefix}-${name}`,
      path: name,
    }));
    writeJson(target, own);
  }
}

/** The libraries whose components draw each other: they keep a `tags.ts`. */
const nesting = Object.entries(LIBRARIES).filter(([library]) => existsSync(at(library, "tags.ts")));

for (const [library, prefix] of nesting) {
  const tagsFile = at(library, "tags.ts");
  const lines = componentsOf(library).map(
    (name) =>
      `      "${prefix}-${name}": Tag<typeof import("./${foldersOf(library).get(name)}/src/index").default>;`,
  );
  const tags = readFileSync(tagsFile, "utf8").replace(
    /(interface IntrinsicElements \{\n)[\s\S]*?(\n {4}\})/,
    (_all, open, close) => `${open}${lines.join("\n")}${close}`,
  );
  write(tagsFile, tags);
}

/**
 * The parts a component declares: the keys of its `parts: { … }` block.
 */
const partsOf = (source) => {
  const start = source.indexOf("\n  parts: {");
  if (start === -1) return [];
  let depth = 0;
  let end = start;
  for (let at = source.indexOf("{", start); at < source.length; at += 1) {
    if (source[at] === "{") depth += 1;
    if (source[at] === "}") depth -= 1;
    if (depth === 0) {
      end = at;
      break;
    }
  }
  return Array.from(
    source.slice(start, end).matchAll(/(\w+): \{\s*description/g),
    (match) => match[1],
  );
};

// `<library>/shared/parts.ts`: for each component, the `exportparts` a parent writes on its tag,
// so the page can style a piece through the block that draws it. A part `button` of `nd-button`
// is exported as `button-button`; what a child already exports from its own children passes
// through under the same name.
for (const [library, prefix] of nesting) {
  const names = componentsOf(library);
  const sources = new Map(
    names.map((name) => [name, readFileSync(sourceOf(library, name), "utf8")]),
  );
  const drawn = (name) =>
    Array.from(
      new Set(
        Array.from(
          sources.get(name).matchAll(new RegExp(`<${prefix}-([a-z-]+)`, "g")),
          (match) => match[1],
        ),
      ),
    ).filter((child) => sources.has(child) && child !== name);
  /** Every name a component shows to its parent: its own parts, prefixed, and its children's. */
  const exposed = (name, seen = new Set()) => {
    if (seen.has(name)) return [];
    seen.add(name);
    return [
      ...partsOf(sources.get(name)).map((part) => `${name}-${part}`),
      ...drawn(name).flatMap((child) => exposed(child, seen)),
    ];
  };
  const lines = names.map((name) => {
    const own = partsOf(sources.get(name)).map((part) => `${part}: ${name}-${part}`);
    const passed = drawn(name).flatMap((child) => exposed(child));
    return `  "${prefix}-${name}": ${JSON.stringify([...own, ...new Set(passed)].join(", "))},`;
  });
  write(
    at(library, "shared", "parts.ts"),
    `/**
 * The \`exportparts\` of every component, written by \`npm run sync\`: do not edit. A parent writes
 * \`exportparts={EXPORT_PARTS["${prefix}-button"]}\` on a child's tag, and the page reaches the child's
 * parts through the parent: \`${prefix}-cart-summary::part(button-button)\`. A part is exported as
 * \`<component>-<part>\`.
 */
export const EXPORT_PARTS = {
${lines.join("\n")}
} as const;
`,
  );
}

// `<library>/README.md`: the three tables of components, so the list never falls behind the
// folders. Each table is rewritten from its header row to its last row; prettier aligns it after.
for (const [library, prefix] of Object.entries(LIBRARIES)) {
  const names = componentsOf(library);
  const sources = new Map(
    names.map((name) => [name, readFileSync(sourceOf(library, name), "utf8")]),
  );
  const drawn = (name) =>
    Array.from(
      new Set(
        Array.from(
          sources.get(name).matchAll(new RegExp(`<${prefix}-([a-z-]+)`, "g")),
          (match) => match[1],
        ),
      ),
    )
      .filter((child) => sources.has(child) && child !== name)
      .sort();
  const pieces = new Set(names.flatMap(drawn));
  // In a library split into `pieces/` and `blocks/`, the folder says what the component is.
  const groups = groupFoldersOf(library);
  if (groups.includes("pieces") && groups.includes("blocks")) {
    const misplaced = names.flatMap((name) => {
      const folder = foldersOf(library).get(name).split("/")[0];
      const should = pieces.has(name) ? "pieces" : "blocks";
      return folder === should ? [] : [`${prefix}-${name} belongs in ${should}/, not ${folder}/`];
    });
    if (misplaced.length > 0) throw new Error(`${library}:\n  ${misplaced.join("\n  ")}`);
  }
  /** The `title` and the `description` a component declares. */
  const about = (name) => {
    const found = sources
      .get(name)
      .match(/^ {2}title: "([^"]*)",\n {2}description:\s*"((?:[^"\\]|\\.)*)",/m);
    if (found === null) throw new Error(`${prefix}-${name}: no title and description to list`);
    return `**${found[1]}.** ${JSON.parse(`"${found[2]}"`)}`;
  };
  const tag = (name) => `\`${prefix}-${name}\``;
  const tables = {
    Pieces: [
      "| Tag | What it is |",
      "| --- | --- |",
      ...names
        .filter((name) => pieces.has(name))
        .map((name) => `| ${tag(name)} | ${about(name)} |`),
    ],
    "Blocks built from pieces": [
      "| Tag | What it is | Built from |",
      "| --- | --- | --- |",
      ...names
        .filter((name) => !pieces.has(name) && drawn(name).length > 0)
        .map((name) => `| ${tag(name)} | ${about(name)} | ${drawn(name).map(tag).join(", ")} |`),
    ],
    "Blocks in one piece": [
      "| Tag | What it is |",
      "| --- | --- |",
      ...names
        .filter((name) => !pieces.has(name) && drawn(name).length === 0)
        .map((name) => `| ${tag(name)} | ${about(name)} |`),
    ],
    // A library of pieces that never draw each other lists them all in one table.
    Components: [
      "| Tag | What it is |",
      "| --- | --- |",
      ...names.map((name) => `| ${tag(name)} | ${about(name)} |`),
    ],
  };
  const readmeFile = at(library, "README.md");
  let readme = readFileSync(readmeFile, "utf8");
  for (const [heading, rows] of Object.entries(tables)) {
    readme = readme.replace(
      new RegExp(`(## ${heading}\\n\\n)(?:\\|.*\\n)+`),
      (_all, open) => `${open}${rows.join("\n")}\n`,
    );
  }
  write(readmeFile, readme);
}

for (const target of written) {
  const options = await prettier.resolveConfig(target);
  const source = readFileSync(target, "utf8");
  writeFileSync(target, await prettier.format(source, { ...options, filepath: target }));
}

const count = Object.keys(LIBRARIES).reduce(
  (sum, library) => sum + componentsOf(library).length,
  0,
);
console.log(
  `Registered ${String(count)} components in ${String(Object.keys(LIBRARIES).length)} libraries.`,
);
