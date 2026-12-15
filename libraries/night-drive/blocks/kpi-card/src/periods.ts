/** The shape of the KPI card's data. */

/** A period of the switch as the `periods` prop gives it. */
export interface Period {
  readonly id: string;
  readonly label: string;
  /** The number of the period. */
  readonly value: number;
  /** Its change in percent against the period before; 0 or missing hides the chip. */
  readonly delta?: number | undefined;
  /** The points of the sparkline, oldest first. */
  readonly points?: readonly number[] | undefined;
  /** The label of each point (a day, a date), shown when the pointer or the keys reach it. */
  readonly labels?: readonly string[] | undefined;
}
