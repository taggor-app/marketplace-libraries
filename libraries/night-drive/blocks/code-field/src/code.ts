/**
 * The arithmetic of the code field, pure: what a code may hold. No DOM, so the tests read values.
 */

/** What a code is made of: digits only, or letters and digits (read in capitals). */
export const KINDS = ["number", "text"] as const;

/** One of `KINDS`. */
export type Kind = (typeof KINDS)[number];

/**
 * A code as the field keeps it, from whatever was typed, pasted or filled in.
 *
 * @param raw - The text as it came (a pasted "123 456", a code from a message).
 * @param kind - What the code is made of.
 * @param length - How many characters it has.
 * @returns The characters that belong to the code, in capitals for `text`, cut at `length`.
 */
export const cleanCode = (raw: string, kind: Kind, length: number): string => {
  const kept =
    kind === "number" ? raw.replace(/\D/g, "") : raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return kept.slice(0, Math.max(0, length));
};
