/**
 * The pure parts of the select: where a key takes the active option and which option a typed text
 * finds. No DOM, so the tests read values.
 */

/** An option of the select. */
export interface Option {
  readonly id: string;
  readonly label: string;
  /** A short line beside the label. */
  readonly hint?: string | undefined;
}

/**
 * The option a key moves to in an open list. The arrows stop at the ends.
 *
 * @param key - The `key` of a keyboard event.
 * @param active - The active option, or -1 for none.
 * @param count - How many options there are.
 * @returns The option to make active, or `undefined` for a key that does not move.
 */
export const movedOption = (key: string, active: number, count: number): number | undefined => {
  if (count <= 0) return undefined;
  if (key === "ArrowDown") return Math.min(count - 1, active + 1);
  if (key === "ArrowUp") return active <= 0 ? 0 : active - 1;
  if (key === "Home" || key === "PageUp") return 0;
  if (key === "End" || key === "PageDown") return count - 1;
  return undefined;
};

/**
 * The option a typed text finds.
 *
 * @param options - The options, in order.
 * @param typed - What was typed in quick succession.
 * @param from - The active option: the search starts after it when one letter is repeated.
 * @returns The first option whose label starts with the text (case ignored), looking from `from`
 * on and wrapping around; -1 when none does.
 */
export const typedOption = (options: readonly Option[], typed: string, from: number): number => {
  const text = typed.toLowerCase();
  if (text === "") return -1;
  // The same letter again steps through the options that start with it.
  const repeated = Array.from(text).every((letter) => letter === text[0]);
  const needle = repeated ? (text[0] ?? "") : text;
  const start = repeated ? from + 1 : Math.max(0, from);
  for (let step = 0; step < options.length; step += 1) {
    const at = (start + step + options.length) % options.length;
    if (options[at]?.label.toLowerCase().startsWith(needle) === true) return at;
  }
  return -1;
};
