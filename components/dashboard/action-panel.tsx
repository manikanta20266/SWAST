'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ACTION_STATUSES, ACTION_TYPES } from '@/lib/rules';
import { planAction, updateActionStatus } from '@/app/college/actions';
import type { ActionOutcome } from '@/lib/outcomes';

export type ActionRow = {
  id: string;
  actionType: string;
  description: string;
  status: string;
  scheduledFor: string | null;
  notes: string | null;
  updatedAt: string;
  targetIndicator?: string | null;
  baselineWaveLabel?: string | null;
  ownerRole?: string | null;
  sessionsHeld?: number | null;
  attendanceCount?: number | null;
  playbookHref?: string | null;
  outcome?: ActionOutcome;
};

function targetLabel(action: ActionRow): string | null {
  if (action.outcome && action.outcome.status !== 'not-targeted') return action.outcome.label;
  return action.targetIndicator ?? null;
}

/** Baseline label, when the server supplied one. Never derived from hidden values. */
function baselineLabel(action: ActionRow): string | null {
  if (action.baselineWaveLabel) return action.baselineWaveLabel;
  if (action.outcome && 'baselineWaveLabel' in action.outcome) return action.outcome.baselineWaveLabel;
  return null;
}

function outcomeStatusLabel(outcome: ActionOutcome): string {
  switch (outcome.status) {
    case 'not-targeted':
      return 'No target set';
    case 'baseline-missing':
      return 'Baseline unavailable';
    case 'awaiting-wave':
      return 'Awaiting the next wave';
    case 'suppressed':
      return 'Hidden (group too small)';
    case 'measured':
      return outcome.unchanged ? 'No change' : outcome.improved ? 'Improved' : 'Worse';
  }
}

/**
 * Renders only the outcome the server calculated. Suppressed, missing and
 * awaiting states show a message and never a value or count.
 */
function OutcomeNote({ outcome }: { outcome: ActionOutcome }) {
  const status = outcomeStatusLabel(outcome);

  if (outcome.status !== 'measured') {
    return (
      <div className="mt-2 rounded-lg bg-canvas px-3 py-2 text-xs">
        <p className="font-semibold text-ink">Outcome: {status}</p>
        <p className="mt-0.5 text-muted">{outcome.message}</p>
      </div>
    );
  }

  const direction = outcome.direction === 'risk' ? 'lower is better' : 'higher is better';
  const signed = `${outcome.change > 0 ? '+' : ''}${outcome.change.toFixed(1)}`;

  return (
    <div className="mt-2 rounded-lg bg-canvas px-3 py-2 text-xs">
      <p className="font-semibold text-ink">Outcome: {status}</p>
      <p className="mt-0.5 text-ink">
        {outcome.label}: {outcome.baselineWaveLabel} {outcome.baselineValue.toFixed(1)} &rarr;{' '}
        {outcome.latestWaveLabel} {outcome.latestValue.toFixed(1)} ({signed} points; {direction})
      </p>
      <p className="mt-0.5 text-muted">
        n={outcome.n.baseline} at baseline, n={outcome.n.latest} at the latest wave. {outcome.caveat}
      </p>
    </div>
  );
}

export function ActionPanel({
  actions,
  defaultActionType,
  defaultDescription,
  defaultTargetIndicator,
  indicatorOptions = [],
  currentWaveLabel,
  ownerRole,
  sessionsHeld,
  attendanceCount,
  playbookHref,
  outcome,
}: {
  actions: ActionRow[];
  defaultActionType?: string;
  defaultDescription?: string;
  defaultTargetIndicator?: string;
  indicatorOptions?: { key: string; label: string }[];
  currentWaveLabel?: string;
  /** Defaults for the create form when it was opened from a suggestion or plan. */
  ownerRole?: string;
  sessionsHeld?: number;
  attendanceCount?: number;
  playbookHref?: string;
  /** Latest outcome supplied by the server for the currently selected target. */
  outcome?: ActionOutcome;
}) {
  return (
    <Card id="actions">
      <CardHeader>
        <CardTitle>Action log</CardTitle>
        <CardDescription>
          Record what the college plans and does, the survey indicator it targets, and group-level progress. This log
          must never contain names, phone numbers, emails, student IDs or any other individual detail — entries with
          those patterns are blocked.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-[#7a2a20]">
          Group-level only. Do not write &quot;which student&quot; or contact details. Describe the activity and the
          group it was for.
        </div>

        {playbookHref ? (
          <p className="text-sm">
            <Link href={playbookHref} className="font-semibold text-primary underline underline-offset-4">
              Open the playbook for this action
            </Link>
          </p>
        ) : null}

        {outcome ? <OutcomeNote outcome={outcome} /> : null}

        <form action={planAction} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="actionType">Action type</Label>
            <Select id="actionType" name="actionType" defaultValue={defaultActionType ?? 'peer_led_skills'}>
              {ACTION_TYPES.map((type) => (
                <option key={type.key} value={type.key}>
                  {type.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <Select id="status" name="status" defaultValue="PLANNED">
              {ACTION_STATUSES.map((status) => (
                <option key={status.key} value={status.key}>
                  {status.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              required
              maxLength={500}
              defaultValue={defaultDescription ?? ''}
              placeholder="For example: two peer-led sessions on saying no and where to get confidential help."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="targetIndicator">Target survey indicator (optional)</Label>
            <Select id="targetIndicator" name="targetIndicator" defaultValue={defaultTargetIndicator ?? ''}>
              <option value="">No target</option>
              {indicatorOptions.map((indicator) => (
                <option key={indicator.key} value={indicator.key}>
                  {indicator.label}
                </option>
              ))}
            </Select>
            {currentWaveLabel ? <input type="hidden" name="baselineWaveLabel" value={currentWaveLabel} /> : null}
            <p className="text-xs text-muted">
              {currentWaveLabel
                ? `Baseline wave: ${currentWaveLabel}. The log compares this wave with the next one.`
                : 'A target needs a baseline wave from this college.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ownerRole">Owner role (optional)</Label>
            <Input
              id="ownerRole"
              name="ownerRole"
              maxLength={80}
              defaultValue={ownerRole ?? ''}
              placeholder="Role only, e.g. student welfare coordinator"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="scheduledFor">Date (optional)</Label>
            <Input id="scheduledFor" name="scheduledFor" type="date" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input id="notes" name="notes" maxLength={400} placeholder="Group, format, follow-up" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sessionsHeld">Sessions held (optional)</Label>
            <Input
              id="sessionsHeld"
              name="sessionsHeld"
              type="number"
              min={0}
              max={500}
              step={1}
              defaultValue={sessionsHeld ?? ''}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="attendanceCount">Group attendance (optional)</Label>
            <Input
              id="attendanceCount"
              name="attendanceCount"
              type="number"
              min={0}
              max={100000}
              step={1}
              defaultValue={attendanceCount ?? ''}
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit">Save action</Button>
          </div>
        </form>

        <div className="space-y-3">
          {actions.length === 0 ? (
            <p className="text-sm text-muted">No actions logged yet.</p>
          ) : (
            actions.map((action) => {
              const target = targetLabel(action);
              const baseline = baselineLabel(action);
              return (
                <div key={action.id} className="rounded-xl border border-line bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">{action.description}</p>
                    <span className="text-xs text-muted">
                      {ACTION_TYPES.find((type) => type.key === action.actionType)?.label ?? action.actionType}
                    </span>
                  </div>
                  {action.notes ? <p className="mt-1 text-xs text-muted">{action.notes}</p> : null}

                  <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs text-muted sm:grid-cols-2">
                    <div>
                      <dt className="inline font-semibold text-ink">Target: </dt>
                      <dd className="inline">{target ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-ink">Baseline: </dt>
                      <dd className="inline">{baseline ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-ink">Owner role: </dt>
                      <dd className="inline">{action.ownerRole ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-ink">Progress: </dt>
                      <dd className="inline">
                        {typeof action.sessionsHeld === 'number' ? `Sessions: ${action.sessionsHeld}` : 'Sessions: —'}
                        {' · '}
                        {typeof action.attendanceCount === 'number'
                          ? `Attendance: ${action.attendanceCount}`
                          : 'Attendance: —'}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-ink">Date: </dt>
                      <dd className="inline">{action.scheduledFor ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-ink">Updated: </dt>
                      <dd className="inline">{action.updatedAt}</dd>
                    </div>
                  </dl>

                  {action.playbookHref ? (
                    <p className="mt-2 text-xs">
                      <Link href={action.playbookHref} className="font-semibold text-primary underline underline-offset-4">
                        Open the playbook
                      </Link>
                    </p>
                  ) : null}

                  {action.outcome ? <OutcomeNote outcome={action.outcome} /> : null}

                  <form action={updateActionStatus} className="mt-3 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="actionId" value={action.id} />
                    <label className="sr-only" htmlFor={`status-${action.id}`}>
                      Status for {action.description}
                    </label>
                    <Select id={`status-${action.id}`} name="status" defaultValue={action.status} className="h-9 w-40 text-sm">
                      {ACTION_STATUSES.map((status) => (
                        <option key={status.key} value={status.key}>
                          {status.label}
                        </option>
                      ))}
                    </Select>
                    <div>
                      <label className="sr-only" htmlFor={`sessions-${action.id}`}>
                        Sessions held for {action.description}
                      </label>
                      <Input
                        id={`sessions-${action.id}`}
                        name="sessionsHeld"
                        type="number"
                        min={0}
                        max={500}
                        step={1}
                        placeholder="Sessions held"
                        className="h-9 w-36 text-sm"
                      />
                    </div>
                    <div>
                      <label className="sr-only" htmlFor={`attendance-${action.id}`}>
                        Group attendance for {action.description}
                      </label>
                      <Input
                        id={`attendance-${action.id}`}
                        name="attendanceCount"
                        type="number"
                        min={0}
                        max={100000}
                        step={1}
                        placeholder="Group attendance"
                        className="h-9 w-40 text-sm"
                      />
                    </div>
                    <Button type="submit" size="sm" variant="outline">
                      Update
                    </Button>
                  </form>
                </div>
              );
            })
          )}
        </div>

        <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-muted">
          Outcome comparisons use group-level scores only. A change between waves is descriptive and does not prove that
          the action caused it.
        </p>
      </CardContent>
    </Card>
  );
}
