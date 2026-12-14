export type BarRow = {
  key: string;
  label: string;
  /** Bar length, 0–1. */
  share: number;
  value: string;
  extra?: string;
  mono?: boolean;
};

/** A table with a bar under each label, so every value is readable as text. */
export function BarRows({ columns, rows }: { columns: string[]; rows: BarRow[] }) {
  return (
    <table className="mt-4 w-full text-sm">
      <thead>
        <tr className="text-muted">
          {columns.map((column, i) => (
            <th
              key={column}
              scope="col"
              className={`pb-1 font-normal ${i === 0 ? "w-full text-left" : "pl-5 text-right whitespace-nowrap"}`}
            >
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key}>
            <th scope="row" className="py-2 text-left font-normal">
              <span className={`break-all ${row.mono ? "font-mono text-[13px]" : ""}`}>
                {row.label}
              </span>
              <span
                aria-hidden
                className="mt-1.5 block h-2 rounded-r bg-accent"
                style={{ width: `${row.share * 100}%`, minWidth: row.share > 0 ? 2 : 0 }}
              />
            </th>
            <td className="pl-5 text-right align-top font-medium tabular-nums py-2">{row.value}</td>
            {row.extra !== undefined && (
              <td className="pl-5 text-right align-top tabular-nums text-muted py-2">{row.extra}</td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
