/**
 * The arithmetic of the vote poll, pure: the counts in the options' order, with the visitor's
 * vote, the share of each option as whole percentages that add up to 100, and which option leads.
 * No DOM, so the tests read numbers.
 */

/**
 * The counts Taggor gave, in the options' order.
 *
 * @param ids - The options' ids, in order.
 * @param counts - Votes per option id; an option nobody chose is absent.
 * @returns One count per option (0 for an absent one).
 */
export const inOrder = (
  ids: readonly string[],
  counts: Readonly<Partial<Record<string, number>>>,
): number[] => ids.map((id) => (Object.hasOwn(counts, id) ? (counts[id] ?? 0) : 0));

/**
 * The counts of every option, with the visitor's vote added.
 *
 * @param results - The counts, in the options' order (missing, negative or broken
 * entries count as 0; extra ones are dropped).
 * @param size - How many options the poll has.
 * @param picked - The position of the option the visitor chose, when they voted.
 * @returns One whole count per option.
 */
export const withVote = (
  results: readonly number[],
  size: number,
  picked: number | undefined,
): number[] =>
  Array.from({ length: size }, (_, at) => {
    const given = results[at] ?? 0;
    const count = Number.isFinite(given) && given > 0 ? Math.floor(given) : 0;
    return at === picked ? count + 1 : count;
  });

/**
 * The share of each option, in whole percentages.
 *
 * @param counts - The counts of every option.
 * @returns One percentage per option; they add up to exactly 100 (largest remainder method: the
 * options that lost most in the rounding get the spare points, the earlier one first), or all 0
 * when nobody voted.
 */
export const shares = (counts: readonly number[]): number[] => {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) return counts.map(() => 0);
  const exact = counts.map((count) => (count / total) * 100);
  const floors = exact.map((value) => Math.floor(value));
  const spare = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, at) => ({ at, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest || a.at - b.at)
    .slice(0, spare)
    .map((entry) => entry.at);
  return floors.map((value, at) => (order.includes(at) ? value + 1 : value));
};

/**
 * The option that leads.
 *
 * @param counts - The counts of every option.
 * @returns The position of the highest count (the first one on a tie), or -1 when nobody voted.
 */
export const leader = (counts: readonly number[]): number => {
  const top = Math.max(0, ...counts);
  return top === 0 ? -1 : counts.indexOf(top);
};
