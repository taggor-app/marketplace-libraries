/**
 * The pure parts of the file field: which files it takes and how a size reads. No DOM, so the
 * tests read values.
 */

/** What the field needs to know of a file. */
export interface FileLike {
  readonly name: string;
  readonly type: string;
  readonly size: number;
}

/** Why a file was left out. */
export type Refusal = "tooBig" | "wrongType" | "tooMany";

/**
 * Whether a file matches an `accept` list, as the `accept` attribute of an `<input>` reads it.
 *
 * @param file - The file.
 * @param accept - Extensions (`.pdf`), media types (`image/png`) and families (`image/*`),
 * separated by commas; blank takes anything.
 * @returns Whether the file is one of them.
 */
export const accepts = (file: FileLike, accept: string | undefined): boolean => {
  const rules = (accept ?? "")
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((rule) =>
    rule.startsWith(".")
      ? name.endsWith(rule)
      : rule.endsWith("/*")
        ? type.startsWith(rule.slice(0, -1))
        : type === rule,
  );
};

/**
 * The files a field keeps out of the ones it is offered.
 *
 * @param held - The files the field already holds.
 * @param offered - The files the visitor adds.
 * @param rules - `accept`: the types taken; `maxBytes`: the most one file weighs (0: any);
 * `maxFiles`: the most the field holds.
 * @returns The files to hold now (a field for one file swaps it), and the first file left out
 * with the reason, when there is one.
 */
export const admit = <Item extends FileLike>(
  held: readonly Item[],
  offered: readonly Item[],
  rules: {
    readonly accept?: string | undefined;
    readonly maxBytes: number;
    readonly maxFiles: number;
  },
): { files: Item[]; refused: { file: Item; why: Refusal } | undefined } => {
  const files = rules.maxFiles === 1 ? [] : [...held];
  let refused: { file: Item; why: Refusal } | undefined;
  for (const file of offered) {
    const why: Refusal | undefined = !accepts(file, rules.accept)
      ? "wrongType"
      : rules.maxBytes > 0 && file.size > rules.maxBytes
        ? "tooBig"
        : files.length >= rules.maxFiles
          ? "tooMany"
          : undefined;
    if (why === undefined) files.push(file);
    else refused ??= { file, why };
  }
  // A swap that brought nothing good keeps what the field had.
  return { files: files.length === 0 && rules.maxFiles === 1 ? [...held] : files, refused };
};

/**
 * A size in words.
 *
 * @param locale - The language.
 * @param bytes - The size in bytes.
 * @returns The size in the largest unit that keeps it at 1 or more ("340 KB", "1.2 MB").
 */
export const formatBytes = (locale: string, bytes: number): string => {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: units[unit],
    unitDisplay: unit === 0 ? "long" : "short",
    maximumFractionDigits: value < 10 && unit > 0 ? 1 : 0,
  }).format(value);
};
