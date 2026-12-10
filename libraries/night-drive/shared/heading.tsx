/**
 * A heading whose level the page chooses. A component cannot know where it sits in the page's
 * outline, so every component with a title takes `level` (1 to 6) and keeps its own look.
 */
import { prop } from "@taggor/component";
import type { ComponentChildren, JSX } from "preact";

/**
 * The `level` prop of a component with a heading.
 *
 * @param level - The level the component uses when the page does not say.
 * @returns A whole number prop from 1 to 6.
 */
export const levelProp = <const Level extends 1 | 2 | 3 | 4 | 5 | 6>(level: Level) =>
  prop.number({
    integer: true,
    min: 1,
    max: 6,
    default: level,
    description:
      "The level of the heading, 1 to 6 (h1 to h6), to fit the page's outline; the look stays.",
  });

/**
 * A heading of the level asked for.
 *
 * @param props - `level`, 1 to 6 (anything else counts as 3), and what an `<h3>` takes.
 * @returns The `<h1>` to `<h6>` element. Each tag is written out: no tag name is built at run
 * time.
 */
export const Heading = ({
  level,
  children,
  ...rest
}: JSX.HTMLAttributes<HTMLHeadingElement> & { level: number; children?: ComponentChildren }) => {
  if (level === 1) return <h1 {...rest}>{children}</h1>;
  if (level === 2) return <h2 {...rest}>{children}</h2>;
  if (level === 4) return <h4 {...rest}>{children}</h4>;
  if (level === 5) return <h5 {...rest}>{children}</h5>;
  if (level === 6) return <h6 {...rest}>{children}</h6>;
  return <h3 {...rest}>{children}</h3>;
};
