/**
 * The size scale of the library: every component with a `size` takes the same five steps, `xs` to
 * `xl`, with `md` by default. What a step measures depends on the component (the height of a
 * control, the width of a picture, the type of a price), and its description says it in pixels.
 *
 * The controls share one ladder of heights, so a button, an icon button, a segmented control and a
 * switch of the same size line up in a row: `CONTROL_PX`.
 */
import { prop } from "@taggor/component";

/** The steps of the scale, smallest first. */
export const SIZES = ["xs", "sm", "md", "lg", "xl"] as const;

/** One of `SIZES`. */
export type Size = (typeof SIZES)[number];

/** The height of a control at each step, in px. */
export const CONTROL_PX = [28, 36, 46, 56, 66] as const;

/**
 * The declaration of a `size` prop.
 *
 * @param px - What each step measures, from `xs` to `xl`, in px.
 * @param measure - What the numbers are, read after them: `"tall"`, `"wide"`, `"thick"`.
 * @returns An enum prop over `SIZES`, `md` by default, whose description gives the numbers.
 */
export const sizeProp = (px: readonly [number, number, number, number, number], measure: string) =>
  prop.enum({
    values: [...SIZES],
    default: "md",
    description: `xs, sm, md, lg or xl: ${px.slice(0, 4).join(", ")} or ${String(px[4])} px ${measure}.`,
  });
