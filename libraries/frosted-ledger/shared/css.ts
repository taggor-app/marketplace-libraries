/**
 * `css`: a template tag that returns its text unchanged. It exists for the editor: most editors
 * highlight and complete CSS inside a template tagged `css`, so a component's styles read like a
 * stylesheet while staying plain strings for `styles`.
 */
export const css = (
  strings: TemplateStringsArray,
  ...values: readonly (string | number)[]
): string => String.raw({ raw: strings }, ...values);

/** A class name, or a value that turns it off. */
export type ClassName = string | false | null | undefined;

/**
 * Joins class names, leaving out the ones that are off.
 *
 * @param names - Class names; `false`, `null`, `undefined` and `""` are skipped.
 * @returns The names separated by one space.
 */
export const cx = (...names: readonly ClassName[]): string =>
  names.filter((name): name is string => typeof name === "string" && name !== "").join(" ");
