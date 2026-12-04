import { INDICATORS } from '@/lib/scoring';
import { recordAudit } from '@/lib/audit';
import { requirePage } from '@/lib/session';
import { NON_CAUSAL_DISCLAIMER } from '@/lib/constants';
import { adoptPlan } from './actions';

export const dynamic = 'force-dynamic';

export default async function CollegeDashboardPage({
  searchParams,
}: {
  searchParams: { plan?: string };
}) {
  const dashboard = await requirePage(['FOCAL']);
  const planned = dashboard.suggestions.find(
    (suggestion) => suggestion.actionType === searchParams.plan,
  );
  const plannedPlaybook = planned ? playbookFor(planned.actionType) : null;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <StaffShell
      roleLabel="College focal person"
      nav={[
        { href: '/college', label: 'Dashboard' },
        { href: '/college/plan', label: '90-day plan' },
        { href: '/college/playbooks', label: 'Playbooks' },
        { href: '/college/waves', label: 'Waves and QR link' },
        { href: '/demo', label: 'Demo guide' },
      ]}
    >
      <Suggestions suggestions={dashboard.suggestions} />

      <Card>
        <CardHeader>
          <CardTitle>90-day plan</CardTitle>
          <CardDescription>
            Turn the triggered suggestions into dated priorities with owner roles, tasks and a review checkpoint.
            Nothing is stored until the priorities are added to the action log.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline">
            <Link href="/college/plan" className="no-underline">
              Open the 90-day plan
            </Link>
          </Button>
          <form action={adoptPlan}>
            <input type="hidden" name="wave" value={dashboard.wave.label} />
            <input type="hidden" name="start" value={today} />
            <Button type="submit" variant="ghost">
              Add plan priorities to the action log
            </Button>
          </form>
        </CardContent>
      </Card>

      <ActionPanel
        actions={actionRows}
        defaultActionType={planned?.actionType}
      />
    </StaffShell>
  );
}
