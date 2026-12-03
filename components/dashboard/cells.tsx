import type { SafeCell } from '@/lib/privacy';
import { cn, formatPoints, formatPct } from '@/lib/utils';

type Format = 'pct' | 'score' | 'points' | 'count';

export function formatCellValue(value: number | null, format: Format): string {
  if (value === null) return '—';
  if (format === 'pct') return formatPct(value);
  if (format === 'score') return `${value.toFixed(1)}/100`;
  if (format === 'points') return formatPoints(value);
  return String(Math.round(value));
}

export function MetricValue({
  cell,
  format = 'score',
  className,
}: {
  cell: SafeCell;
  format?: Format;
  className?: string;
}) {
  if (cell.suppressed) {
    return <span className={cn('text-xs italic text-muted', className)}>{cell.note ?? 'Not shown (group too small)'}</span>;
  }
  return (
    <span className={cn('font-semibold tabular-nums text-ink', className)}>
      {formatCellValue(cell.value, format)}
      {cell.n !== null ? <span className="ml-1 text-xs font-normal text-muted">(n={cell.n})</span> : null}
    </span>
  );
}

export function StatCard({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-canvas px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1 text-lg">{children}</div>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function DirectionNote({ direction }: { direction: 'risk' | 'protective' }) {
  return (
    <p className="text-xs font-medium text-muted">
      {direction === 'risk' ? 'Higher score = more risk (lower is better).' : 'Higher score = more protective (higher is better).'}
    </p>
  );
}
