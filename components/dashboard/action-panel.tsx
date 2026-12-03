'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ACTION_STATUSES, ACTION_TYPES } from '@/lib/rules';
import { planAction, updateActionStatus } from '@/app/college/actions';

export type ActionRow = {
  id: string;
  actionType: string;
  description: string;
  status: string;
  scheduledFor: string | null;
  notes: string | null;
  updatedAt: string;
};

export function ActionPanel({
  actions,
  defaultActionType,
  defaultDescription,
}: {
  actions: ActionRow[];
  defaultActionType?: string;
  defaultDescription?: string;
}) {
  return (
    <Card id="actions">
      <CardHeader>
        <CardTitle>Action log</CardTitle>
        <CardDescription>
          Record what the college plans and does. This log must never contain names, phone numbers, emails, student IDs
          or any other individual detail — entries with those patterns are blocked.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-[#7a2a20]">
          Group-level only. Do not write &quot;which student&quot; or contact details. Describe the activity and the
          group it was for.
        </div>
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
            <Label htmlFor="scheduledFor">Date (optional)</Label>
            <Input id="scheduledFor" name="scheduledFor" type="date" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input id="notes" name="notes" maxLength={400} placeholder="Group, format, follow-up" />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit">Save action</Button>
          </div>
        </form>

        <div className="space-y-3">
          {actions.length === 0 ? (
            <p className="text-sm text-muted">No actions logged yet.</p>
          ) : (
            actions.map((action) => (
              <div key={action.id} className="rounded-xl border border-line bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{action.description}</p>
                  <span className="text-xs text-muted">
                    {ACTION_TYPES.find((type) => type.key === action.actionType)?.label ?? action.actionType}
                  </span>
                </div>
                {action.notes ? <p className="mt-1 text-xs text-muted">{action.notes}</p> : null}
                <p className="mt-1 text-xs text-muted">
                  Date: {action.scheduledFor ?? '—'} · Updated: {action.updatedAt}
                </p>
                <form action={updateActionStatus} className="mt-2 flex flex-wrap items-center gap-2">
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
                  <Button type="submit" size="sm" variant="outline">
                    Update status
                  </Button>
                </form>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
