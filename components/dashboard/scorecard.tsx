import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { ScorecardRow } from '@/lib/payloads';
import { updateTarget } from '@/app/college/actions';
import { MetricValue } from './cells';

function formatFor(key: string): 'pct' | 'score' {
  if (key === 'reach_participation' || key.startsWith('delayed') || key.includes('use')) return 'pct';
  return 'score';
}

export function Scorecard({
  rows,
  editable = false,
  currentLabel,
}: {
  rows: ScorecardRow[];
  editable?: boolean;
  currentLabel: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pilot scorecard</CardTitle>
        <CardDescription>
          Baseline fills automatically from T0. Targets are <strong className="text-ink">pilot assumptions, not a
          promise</strong>. {currentLabel} shows the current wave.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Metric</TableHead>
              <TableHead>T0 baseline</TableHead>
              <TableHead>{currentLabel}</TableHead>
              <TableHead>Target (pilot assumption, not a promise)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell className="min-w-[13rem]">
                  <span className="font-medium text-ink">{row.label}</span>
                  {row.note ? <span className="mt-0.5 block text-xs text-muted">{row.note}</span> : null}
                </TableCell>
                <TableCell>{row.baseline ? <MetricValue cell={row.baseline} format={formatFor(row.key)} /> : <span className="text-xs text-muted">No T0 data</span>}</TableCell>
                <TableCell>
                  <MetricValue cell={row.current} format={formatFor(row.key)} />
                </TableCell>
                <TableCell>
                  {editable ? (
                    <form action={updateTarget} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="metricKey" value={row.key} />
                      <Input
                        name="target"
                        defaultValue={row.target}
                        aria-label={`Target for ${row.label}`}
                        className="h-9 w-40 text-sm"
                        maxLength={60}
                      />
                      <Button type="submit" size="sm" variant="outline">
                        Save
                      </Button>
                    </form>
                  ) : (
                    <span className="text-sm">{row.target}</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-3 text-xs text-muted">
          Percent metrics show the share of respondents; score metrics are 0-100 with the direction labelled. Small
          groups are suppressed.
        </p>
      </CardContent>
    </Card>
  );
}
