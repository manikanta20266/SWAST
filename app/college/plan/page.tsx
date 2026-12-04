import { Alert } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PrintButton } from '@/components/print-button';
import { adoptPlan } from '@/app/college/actions';
import { prisma } from '@/lib/db';
import { loadCollegeDashboard } from '@/lib/loaders';
import { buildNinetyDayPlan, isIsoDate } from '@/lib/plan';
import { playbookFor } from '@/lib/playbooks';
import { StaffShell } from '@/components/staff-shell';
import { recordAudit } from '@/lib/audit';
import { requirePage } from '@/lib/session';
import { NON_CAUSAL_DISCLAIMER } from '@/lib/constants';

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  pii: 'That entry looked like it contained an individual identifier (phone number, email or ID). Action logs are group-level only, so it was not saved.',
  empty: 'Please add a short description before saving.',
  type: 'That option is not valid. Please choose one of the listed options.',
  scope: 'You can only change records for your own college.',
};

export default async function CollegePlanPage({
  searchParams,
}: {
  searchParams: { plan?: string; error?: string; saved?: string };
}) {
  const session = await requirePage(['FOCAL']);
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { collegeId: true } });

  if (!user?.collegeId) {
    return (
      <StaffShell title="90-day plan" roleLabel="College focal person">
        <Alert variant="warning">This account is not linked to a college. Ask the administrator to link it.</Alert>
      </StaffShell>
    );
  }

  const data = await loadCollegeDashboard(user.collegeId);
  if (!data) {
    return (
      <StaffShell title="90-day plan" roleLabel="College focal person">
        <Alert variant="warning">No wave has been created for this college yet.</Alert>
      </StaffShell>
    );
  }

  const { dashboard } = data;
  await recordAudit(session.user, 'plan.view', 'College', {
    collegeId: dashboard.college.id,
    wave: dashboard.wave.label,
  });

  // Build plan input from dashboard data
  const suggestions = dashboard.suggestions.filter(
    (s) => s.triggered && playbookFor(s.actionType) !== null,
  );
  const actions = await prisma.actionLog.findMany({
    where: { collegeId: dashboard.college.id },
    orderBy: [{ updatedAt: 'desc' }],
    take: 50,
  });

  const planInput = {
    waveLabel: dashboard.wave.label,
    startDate: isIsoDate(searchParams.plan) ? searchParams.plan : dashboard.wave.label.includes('T')
      ? new Date().toISOString().slice(0, 10)
      : dashboard.wave.label,
    suggestions,
    actions: actions.map((action) => ({
      actionType: action.actionType,
      status: action.status,
    })),
  };

  const plan = await buildNinetyDayPlan(planInput);

  return (
    <StaffShell
      title={dashboard.college.name}
      subtitle={`${dashboard.college.districtName} · ${dashboard.wave.label} (${dashboard.wave.status})`}
      roleLabel="College focal person"
      nav={[
        { href: '/college', label: 'Dashboard' },
        { href: '/college/playbooks', label: 'Playbooks' },
        { href: '/demo', label: 'Demo guide' },
      ]}
    >
      {searchParams.error && <Alert variant="warning">{ERRORS[searchParams.error]}</Alert>}
      {searchParams.saved ? <Alert variant="success">Saved.</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>90-day plan</CardTitle>
          <CardDescription>
            Turn the triggered suggestions into dated priorities with owner roles, tasks and a review checkpoint.
            Nothing is stored until the priorities are added to the action log.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold mb-6">90-day plan</h1>

          <div className="mb-6">
            <p className="text-sm text-muted">
              Start: {plan.startDate} · End: {plan.endDate} · Checkpoint: {plan.checkpoint.waveLabel} on {plan.checkpoint.date}
            </p>
          </div>

          

          <form action={adoptPlan}>
            <input type="hidden" name="wave" value={dashboard.wave.label} />
            <input type="hidden" name="start" value={new Date().toISOString().slice(0, 10)} />
            <Button type="submit" variant="ghost">
              Add plan priorities to the action log
            </Button>
          </form>

          <PrintButton />
        </CardContent>
      </Card>

      <div className="mt-8">
        <h2 className="text-xl font-bold mb-6">Priority details</h2>
        {plan.priorities.map((priority) => (
          <Card key={priority.actionType} className="mb-6">
            <CardHeader>
              <CardTitle>{priority.title}</CardTitle>
              <CardDescription>{priority.tagline}</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-canvas px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Owner role</dt>
                  <dd className="mt-0.5">{priority.ownerRole}</dd>
                </div>
                <div className="rounded-lg bg-canvas px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Target indicator</dt>
                  <dd className="mt-0.5">{priority.targetIndicator}</dd>
                </div>
                <div className="rounded-lg bg-canvas px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Gap</dt>
                  <dd className="mt-0.5">{priority.gap?.toFixed(1) || '—'}</dd>
                </div>
              </dl>

              <p className="mt-2 text-body">{priority.reasons.join('. ')}</p>

              <p className="mt-2 text-sm text-muted">
                {priority.phases.map((phase) => `${phase.label}: ${phase.tasks.join(', ')}`).join('. ')}
              </p>
            </CardContent>
          </Card>
        ))}

        {plan.note ? (
          <Card>
            <CardHeader>
              <CardTitle>Note</CardTitle>
            </CardHeader>
            <CardContent>{plan.note}</CardContent>
          </Card>
        ) : null}
      </div>
    </StaffShell>
  );
}