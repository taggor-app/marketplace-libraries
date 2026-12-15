/**
 * The pure parts of the avatar: the initials of a name and the hue that goes with it. No DOM, so
 * the tests read values.
 */

/**
 * The initials of a name: the first letter of the first word and of the last one.
 *
 * @param name - A person's name.
 * @returns One or two letters in upper case, or `""` for a blank name.
 */
export const initialsOf = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = Array.from(words[0] ?? "")[0] ?? "";
  const last = words.length > 1 ? (Array.from(words[words.length - 1] ?? "")[0] ?? "") : "";
  return (first + last).toLocaleUpperCase();
};

/**
 * The hue of a name: the same name always gets the same color.
 *
 * @param name - A person's name.
 * @returns A hue from 0 to 359.
 */
export const hueOf = (name: string): number => {
  let sum = 0;
  for (const point of name.trim().toLowerCase())
    sum = (sum * 31 + (point.codePointAt(0) ?? 0)) % 360;
  return sum;
};
