/**
 * The text alternative of a chart: the same data as a table, for a screen reader only.
 */

/**
 * A two-column table that only assistive technology reads.
 *
 * @param props - `caption`: what the data is; `head`: the two column headings; `rows`: one
 * pair per row, the row's name and its value.
 * @returns The table inside a visually hidden block (`.nd-sr`).
 */
export const DataTable = ({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: readonly [string, string];
  rows: readonly (readonly [string, string])[];
}) => (
  <div class="nd-sr">
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{head[0]}</th>
          <th scope="col">{head[1]}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, value], index) => (
          <tr key={index}>
            <th scope="row">{name}</th>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
