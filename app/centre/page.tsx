import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StaffShell } from '@/components/staff-shell';
import { MetricValue } from '@/components/dashboard/cells';
import { prisma } from '@/lib/db';
import { loadCentreTallies } from '@/lib/loaders';
import { metricCell } from '@/lib/privacy';
import { recordAudit } from '@/lib/audit';
import { requirePage } from '@/lib/session';
import { monthKey } from '@/lib/utils';
import { submitTally } from './actions';

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  period: 'Please choose a valid month.',
  numbers: 'Enter whole numbers of zero or more for each count.',
  handoff: 'College hand-offs cannot be more than total contacts.',
};

export default async function CentrePage({ searchParams }: { searchParams: { error?: string; saved?: string } }) {
  const session = await requirePage(['CENTRE']);
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { centreId: true } });
  if (!user?.centreId) {
    return (
      <StaffShell title="Service tally" roleLabel="Service partner">
        <Alert variant="warning">This account is not linked to a service centre.</Alert>
      </StaffShell>
    );
  }

  const data = await loadCentreTallies(user.centreId);
  if (!data) {
    return (
      <StaffShell title="Service tally" roleLabel="Service partner">
        <Alert variant="warning">This centre could not be found.</Alert>
      </StaffShell>
    );
  }

  await recordAudit(session.user, 'tally.view', 'ServiceDirectoryEntry', { centreId: user.centreId });

  return (
    <StaffShell
      title={data.centre.name}
      subtitle={`${data.centre.district.name} · ${data.centre.type}`}
      roleLabel="Service partner"
    >
      {searchParams.error && ERRORS[searchParams.error] ? (
        <Alert variant="warning">{ERRORS[searchParams.error]}</Alert>
      ) : null}
      {searchParams.saved ? <Alert variant="success">Tally saved.</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Report a period tally</CardTitle>
          <CardDescription>
            Counts only. Do not enter names, phone numbers, student IDs or any individual detail. One row per month;
            saving the same month again replaces it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={submitTally} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="period">Month</Label>
              <Input id="period" name="period" type="month" defaultValue={monthKey(new Date())} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contacts">Contacts received</Label>
              <Input id="contacts" name="contacts" type="number" min={0} step={1} required defaultValue={0} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="viaCollegeHandoff">Of which came via college hand-off</Label>
              <Input id="viaCollegeHandoff" name="viaCollegeHandoff" type="number" min={0} step={1} required defaultValue={0} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="followUps">Follow-up sessions held</Label>
              <Input id="followUps" name="followUps" type="number" min={0} step={1} required defaultValue={0} />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit">Save tally</Button>
            </div>
          </form>
          <p className="mt-3 text-xs text-muted">
            A hand-off means the student was given a warm introduction to this centre. It is self-reported by the centre
            and never recorded per person.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reported periods</CardTitle>
          <CardDescription>
            Counts below the minimum group size (n ≥ {data.minCell}) are suppressed on display and in district views.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.tallies.length === 0 ? (
            <p className="text-sm text-muted">No periods reported yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Period</TableHead>
                  <TableHead>Contacts</TableHead>
                  <TableHead>Via college hand-off</TableHead>
                  <TableHead>Follow-ups</TableHead>
                  <TableHead>Submitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.tallies.map((tally) => (
                  <TableRow key={tally.id}>
                    <TableCell className="font-medium text-ink">{tally.period}</TableCell>
                    <TableCell>
                      <MetricValue
                        cell={metricCell('contacts', 'Contacts', tally.contacts, tally.contacts, data.minCell)}
                        format="count"
                      />
                    </TableCell>
                    <TableCell>
                      <MetricValue
                        cell={metricCell('handoff', 'Hand-off', tally.viaCollegeHandoff, tally.viaCollegeHandoff, data.minCell)}
                        format="count"
                      />
                    </TableCell>
                    <TableCell>
                      <MetricValue
                        cell={metricCell('followUps', 'Follow-ups', tally.followUps, tally.followUps, data.minCell)}
                        format="count"
                      />
                    </TableCell>
                    <TableCell>{tally.submittedAt.toISOString().slice(0, 10)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </StaffShell>
  );
}
