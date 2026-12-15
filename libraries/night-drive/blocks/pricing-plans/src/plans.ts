/**
 * The pure parts of the pricing plans: the plan shape, the price of a period and the saving the
 * switch advertises. No DOM, so the tests read values.
 */

/** The billing periods of the switch. */
export const PERIODS = ["monthly", "yearly"] as const;

/** One of `PERIODS`. */
export type Period = (typeof PERIODS)[number];

/** A plan as the `plans` prop gives it; both prices are per month. */
export interface Plan {
  readonly id: string;
  readonly name: string;
  readonly blurb?: string | undefined;
  readonly monthly: number;
  readonly yearly: number;
  readonly features?: readonly string[] | undefined;
  readonly featured?: boolean | undefined;
  readonly link?: string | undefined;
}

/**
 * The monthly price of a plan in a period.
 *
 * @param plan - The plan.
 * @param period - The period the switch is on.
 * @returns `plan.yearly` (the price per month when paid by the year) or `plan.monthly`.
 */
export const priceOf = (plan: Plan, period: Period): number =>
  period === "yearly" ? plan.yearly : plan.monthly;

/**
 * What a plan saves by the year.
 *
 * @param plan - The plan.
 * @returns The whole percentage the yearly price takes off the monthly one; 0 when it saves nothing.
 */
const savingOf = (plan: Plan): number =>
  plan.yearly < plan.monthly ? Math.round((1 - plan.yearly / plan.monthly) * 100) : 0;

/**
 * The saving the yearly period advertises.
 *
 * @param plans - Every plan; a free plan (no monthly price) counts for nothing.
 * @returns The largest whole percentage a paid plan saves by the year (0 when none saves), and
 * whether every paid plan saves that much: when they differ, the badge says "up to".
 */
export const yearlySaving = (plans: readonly Plan[]): { most: number; same: boolean } => {
  const savings = plans.filter((plan) => plan.monthly > 0).map(savingOf);
  const most = Math.max(0, ...savings);
  return { most, same: savings.every((saving) => saving === most) };
};
