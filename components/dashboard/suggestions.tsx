import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Suggestion } from '@/lib/rules';

function reasonText(reason: Suggestion['reasons'][number]): string {
  const comparator = reason.comparator === 'GTE' ? 'at or above' : 'at or below';
  const observed = reason.suppressed ? 'not shown (group too small)' : `${reason.observed}/100`;
  return `${reason.label}: ${observed}, suggested when ${comparator} ${reason.threshold}/100`;
}

export function Suggestions({ suggestions }: { suggestions: Suggestion[] }) {
  const triggered = suggestions.filter((suggestion) => suggestion.triggered);
  const notTriggered = suggestions.filter((suggestion) => !suggestion.triggered);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Suggested actions</CardTitle>
        <CardDescription>
          Generated from the rule table using this wave&apos;s group scores. Suggestions are options, not orders. Only
          scores above the minimum group size can trigger a suggestion.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {triggered.length === 0 ? (
          <p className="rounded-lg bg-canvas px-3 py-4 text-sm text-muted">
            No rule was triggered for this wave. This is not a judgement that nothing is needed; it means the measured
            thresholds were not crossed.
          </p>
        ) : (
          triggered.map((suggestion) => (
            <div key={suggestion.id} className="rounded-xl border border-primary/25 bg-primary-soft/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-primary-dark">{suggestion.title}</h3>
                <Badge>Suggested option</Badge>
              </div>
              <p className="mt-1 text-sm text-body">{suggestion.body}</p>
              <div className="mt-3 rounded-lg bg-white px-3 py-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Why</p>
                <ul className="mt-1 space-y-1">
                  {suggestion.reasons.map((reason) => (
                    <li key={reason.indicator} className="text-xs text-body">
                      {reasonText(reason)}
                      {reason.met ? <strong className="text-primary-dark"> — met</strong> : null}
                    </li>
                  ))}
                </ul>
              </div>
              <Button asChild size="sm" className="mt-3">
                <Link href={`/college?plan=${suggestion.actionType}#actions`} className="no-underline">
                  Plan this action
                </Link>
              </Button>
            </div>
          ))
        )}

        {notTriggered.length > 0 ? (
          <details className="rounded-lg border border-line bg-white px-3 py-2">
            <summary className="cursor-pointer text-sm font-semibold text-ink">
              Actions not indicated in this wave ({notTriggered.length})
            </summary>
            <ul className="mt-2 space-y-3">
              {notTriggered.map((suggestion) => (
                <li key={suggestion.id}>
                  <p className="text-sm font-medium text-ink">{suggestion.title}</p>
                  <ul className="mt-1 space-y-1">
                    {suggestion.reasons.map((reason) => (
                      <li key={reason.indicator} className="text-xs text-muted">
                        {reasonText(reason)}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}
