import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StaffShell } from '@/components/staff-shell';
import { DistributionTable, GenderPanel } from '@/components/dashboard/distribution';
import { FactorBarChart, TrendChart } from '@/components/dashboard/charts';
import { DirectionNote, MetricValue, StatCard } from '@/components/dashboard/cells';
import { Scorecard } from '@/components/dashboard/scorecard';
import { Suggestions } from '@/components/dashboard/suggestions';
import { ActionPanel, type ActionRow } from '@/components/dashboard/action-panel';
import { prisma } from '@/lib/db';
import { loadCollegeDashboard } from '@/lib/loaders';
import { evaluateActionOutcome } from '@/lib/outcomes';
import { playbookFor, playbookHref } from '@/lib/playbooks';
import { adoptPlan } from './actions';
import { INDICATORS } from '@/lib/scoring';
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

export default async function CollegeDashboardPage({
  searchParams,
}: {
  searchParams: { wave?: string; error?: string; saved?: string; plan?: string };
}) {
  const session = await requirePage(['FOCAL']);
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { collegeId: true } });

  if (!user?.collegeId) {
    return (
      <StaffShell title="College dashboard" roleLabel="College focal person">
        <Alert variant="warning">This account is not linked to a college. Ask the administrator to link it.</Alert>
      </StaffShell>
    );
  }

  const data = await loadCollegeDashboard(user.collegeId, searchParams.wave);
  if (!data) {
    return (
      <StaffShell title="College dashboard" roleLabel="College focal person">
        <Alert variant="warning">No wave has been created for this college yet.</Alert>
      </StaffShell>
    );
  }

  const { dashboard } = data;
  await recordAudit(session.user, 'dashboard.view', 'College', {
    collegeId: dashboard.college.id,
    wave: dashboard.wave.label,
  });

  const actions = await prisma.actionLog.findMany({
    where: { collegeId: dashboard.college.id },
    orderBy: [{ updatedAt: 'desc' }],
    take: 15,
  });

  const actionRows: ActionRow[] = actions.map((action) => ({
    id: action.id,
    actionType: action.actionType,
    description: action.description,
    status: action.status,
    scheduledFor: action.scheduledFor ? action.scheduledFor.toISOString().slice(0, 10) : null,
    notes: action.notes,
    updatedAt: action.updatedAt.toISOString().slice(0, 10),
    targetIndicator: action.targetIndicator,
    baselineWaveLabel: action.baselineWaveLabel,
    ownerRole: action.ownerRole,
    sessionsHeld: action.sessionsHeld,
    attendanceCount: action.attendanceCount,
    playbookHref: playbookHref(action.actionType),
    // Computed on the server from privacy-filtered wave cells; the panel only renders it.
    outcome: evaluateActionOutcome(action, data.waveScores, data.minCell),
  }));

  const indicatorOptions = INDICATORS.map((indicator) => ({ key: indicator.key, label: indicator.label }));

  const riskChart = dashboard.factorProfile.risk
    .filter((cell) => !cell.suppressed)
    .map((cell) => ({ name: cell.label, value: cell.value ?? 0 }));

  const protectiveChart = dashboard.factorProfile.protective
    .filter((cell) => !cell.suppressed)
    .map((cell) => ({ name: cell.label, value: cell.value ?? 0 }));

  const hiddenFactors = [
    ...dashboard.factorProfile.risk.filter((cell) => cell.suppressed),
  ].map((cell) => cell.label);

  const trendData = dashboard.trend.map((row) => ({
    wave: row.label,
    risk: row.risk.suppressed ? null : row.risk.value,
    protective: row.protective.suppressed ? null : row.protective.value,
  }));

  const planned = dashboard.suggestions.find((suggestion) => suggestion.actionType === searchParams.plan);
  const plannedPlaybook = planned ? playbookFor(planned.actionType) : null;

  return (
    <StaffShell
      title={dashboard.college.name}
      subtitle={`${dashboard.college.districtName} · ${dashboard.wave.label} (${dashboard.wave.status}) · ${dashboard.college.isComparison ? 'Comparison college' : 'Pilot college'}`}
      roleLabel="College focal person"
      nav={[
        { href: '/college', label: 'Dashboard' },
        { href: '/college/plan', label: '90-day plan' },
        { href: '/college/playbooks', label: 'Playbooks' },
        { href: '/college/waves', label: 'Waves and QR link' },
        { href: '/demo', label: 'Demo guide' },
      ]}
    >
      {searchParams.error && ERRORS[searchParams.error] ? (
        <Alert variant="warning">{ERRORS[searchParams.error]}</Alert>
      ) : null}
      {searchParams.saved ? <Alert variant="success">Saved.</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Participation and reach</CardTitle>
          <CardDescription>
            The denominator is the enrolled count entered by the college. {NON_CAUSAL_DISCLAIMER}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Participation rate" hint="Responses ÷ enrolled">
            <MetricValue cell={dashboard.participation} format="pct" />
          </StatCard>
          <StatCard label="Responses this wave">
            <MetricValue cell={dashboard.responseCount} format="count" />
          </StatCard>
          <StatCard label="Enrolled (college-entered)">
            {dashboard.college.enrolledCount.toLocaleString()}
          </StatCard>
          <StatCard label="Minimum group size" hint="Smaller groups are never shown">
            n ≥ {dashboard.dataQuality.minCell}
          </StatCard>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Risk profile this wave</CardTitle>
            <CardDescription>Group-level scores, 0-100.</CardDescription>
            <DirectionNote direction="risk" />
          </CardHeader>
          <CardContent>
            <FactorBarChart data={riskChart} color="#A33B2E" ariaLabel="Risk factor scores for this wave, lower is better" />
            {hiddenFactors.length > 0 ? (
              <p className="mt-2 text-xs text-muted">
                Not shown (group too small): {hiddenFactors.join(', ')}.
              </p>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Protective profile this wave</CardTitle>
            <CardDescription>Group-level scores, 0-100.</CardDescription>
            <DirectionNote direction="protective" />
          </CardHeader>
          <CardContent>
            <FactorBarChart
              data={protectiveChart}
              color="#1B5E43"
              ariaLabel="Protective factor scores for this wave, higher is better"
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Change vs previous wave</CardTitle>
          <CardDescription>
            {dashboard.change.previousWaveLabel
              ? `Compared with ${dashboard.change.previousWaveLabel}. Compare change, not raw levels.`
              : 'No previous wave is available yet.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Factor</TableHead>
                <TableHead>Previous</TableHead>
                <TableHead>Current</TableHead>
                <TableHead>Change</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dashboard.factorProfile.risk.map((cell, index) => (
                <TableRow key={cell.key}>
                  <TableCell>
                    <span className="font-medium text-ink">{cell.label}</span>
                    <span className="block text-xs text-muted">Risk · lower is better</span>
                  </TableCell>
                  <TableCell>
                    {dashboard.change.previous.risk[index] ? (
                      <MetricValue cell={dashboard.change.previous.risk[index]} format="score" />
                    ) : (
                      <span className="text-xs text-muted">No previous wave</span>
                    )
                  }
                  </TableCell>
                  <TableCell>
                    <MetricValue cell={cell} format="score" />
                  </TableCell>
                  <TableCell>
                    <MetricValue cell={dashboard.change.risk[index]} format="points" />
                  </TableCell>
                </TableRow>
              ))}
              {dashboard.factorProfile.protective.map((cell, index) => (
                <TableRow key={cell.key}>
                  <TableCell>
                    <span className="font-medium text-ink">{cell.label}</span>
                    <span className="block text-xs text-muted">Protective · higher is better</span>
                  </TableCell>
                  <TableCell>
                    {dashboard.change.previous.protective[index] ? (
                      <MetricValue cell={dashboard.change.previous.protective[index]} format="score" />
                    ) : (
                      <span className="text-xs text-muted">No previous wave</span>
                    )
                  }
                  </TableCell>
                  <TableCell>
                    <MetricValue cell={cell} format="score" />
                  </TableCell>
                  <TableCell>
                    <MetricValue cell={dashboard.change.protective[index]} format="points" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-muted">{dashboard.disclaimer}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Group breakdowns</CardTitle>
          <CardDescription>
            Broad bands only, at most two at a time. Small groups are suppressed and one extra cell is hidden when a total would otherwise reveal a small group.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          <DistributionTable distribution={dashboard.distributions.ageBand} />
          <DistributionTable distribution={dashboard.distributions.yearBand} />
          <DistributionTable distribution={dashboard.distributions.streamGroup} />
          <GenderPanel block={dashboard.distributions.gender} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Trend across waves</CardTitle>
          <CardDescription>
            Overall scores only. Waves below the minimum group size are left blank rather than plotted as zero.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TrendChart data={trendData} />
        </CardContent>
      </Card>

      <Suggestions suggestions={dashboard.suggestions} />

      <ActionPanel
        actions={actionRows}
        defaultActionType={planned?.actionType}
        defaultDescription={planned ? `${planned.title}: ${planned.body}` : undefined}
        defaultTargetIndicator={plannedPlaybook?.targetIndicators[0]}
        indicatorOptions={indicatorOptions}
        currentWaveLabel={dashboard.wave.label}
        playbookHref={planned ? playbookHref(planned.actionType) ?? undefined : undefined}
      />

      <div id="scorecard">
        <Scorecard rows={dashboard.scorecard} editable currentLabel={`${dashboard.wave.label} current`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Data quality</CardTitle>
          <CardDescription>Reported, never used to silently discard responses.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Consistency flag rate" hint="Unlikely answer patterns, flagged">
            <MetricValue cell={dashboard.dataQuality.consistencyFlagRate} format="pct" />
          </StatCard>
          <StatCard label="Responses">
            <MetricValue cell={dashboard.dataQuality.responseCount} format="count" />
          </StatCard>
          <StatCard label="Suppressed cells on this page">{dashboard.dataQuality.suppressedCells}</StatCard>
        </CardContent>
        <CardContent>
          <p className="text-xs text-muted">{dashboard.dataQuality.note}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>This wave</CardTitle>
          <CardDescription>
            Share the anonymous link or print the QR code for students aged 18+.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Badge variant={dashboard.wave.status === 'OPEN' ? 'default' : 'muted'}>
            {dashboard.wave.status}
          </Badge>
          <Button asChild>
            <Link href="/college/waves" className="no-underline">
              Open wave link and QR code
            </Link>
          </Button>
        </CardContent>
      </Card>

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
            <input type="hidden" name="start" value={new Date().toISOString().slice(0, 10)} />
            <Button type="submit" variant="ghost">
              Add plan priorities to the action log
            </Button>
          </form>
        </CardContent>
      </Card>
    </StaffShell>
  );
}