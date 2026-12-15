/**
 * The pure part of the footer: its links, gathered in columns by their group. No DOM, so the
 * tests read lists.
 */

/** A link of the footer, as the `links` prop gives it. */
export interface FooterLink {
  readonly label: string;
  readonly link: string;
  /** The heading of the column the link goes in. */
  readonly group?: string | undefined;
}

/** A column of the footer. */
export interface Group {
  /** The column's heading; `""` for the links that name no group. */
  readonly heading: string;
  readonly links: readonly FooterLink[];
}

/**
 * The columns of the footer.
 *
 * @param links - The links, in order.
 * @returns One column per group, in the order each group first appears, each with its links in
 * order; links without a group share a column with no heading.
 */
export const groupsOf = (links: readonly FooterLink[]): Group[] => {
  const groups = new Map<string, FooterLink[]>();
  for (const link of links) {
    const heading = link.group?.trim() ?? "";
    groups.set(heading, [...(groups.get(heading) ?? []), link]);
  }
  return Array.from(groups, ([heading, members]) => ({ heading, links: members }));
};
