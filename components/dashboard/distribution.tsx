import type { Distribution, SafeCell } from '@/lib/privacy';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCellValue } from './cells';

export function DistributionTable({ distribution }: { distribution: Distribution }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{distribution.label}</h3>
        <span className="text-xs text-muted">
          {distribution.total && !distribution.total.suppressed
            ? `All respondents: n=${distribution.total.n}`
            : 'Total not shown'}
        </span>
      </div>
      <Table className="mt-2">
        <TableHeader>
          <TableRow>
            <TableHead>Group</TableHead>
            <TableHead>Share</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {distribution.cells.map((cell) => (
            <TableRow key={cell.key}>
              <TableCell>{cell.label}</TableCell>
              <TableCell>
                {cell.suppressed ? (
                  <span className="text-xs italic text-muted">{cell.note ?? 'Not shown (group too small)'}</span>
                ) : (
                  <span className="tabular-nums">
                    {formatCellValue(cell.value, 'pct')} <span className="text-xs text-muted">(n={cell.n})</span>
                  </span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {distribution.complementaryApplied ? (
        <p className="mt-2 text-xs text-muted">
          One additional group is hidden so the small group cannot be worked out by subtraction.
        </p>
      ) : null}
    </div>
  );
}

export function GenderPanel({
  block,
}: {
  block: { shown: true; distribution: Distribution } | { shown: false; reason: string; cells: SafeCell[] };
}) {
  if (!block.shown) {
    return (
      <div>
        <h3 className="text-sm font-semibold text-ink">Gender</h3>
        <p className="mt-2 rounded-lg bg-canvas px-3 py-3 text-xs text-muted">{block.reason}</p>
      </div>
    );
  }
  return <DistributionTable distribution={block.distribution} />;
}
