import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StaffShell } from '@/components/staff-shell';
import { MetricValue, StatCard } from '@/components/dashboard/cells';
import { Scorecard } from '@/components/dashboard/scorecard';
import { prisma } from '@/lib/db';
import { loadDistrictDashboard } from '@/lib/loaders';
import { recordAudit } from '@/lib/audit';
import { requirePage } from '@/lib/session';
import { ADAPT_EXTEND_STOP, CORE_ELEMENTS, LOCAL_ELEMENTS, NON_CAUSAL_DISCLAIMER, SCALE_GATES } from '@/lib/constants';
import { updateGates, setRecommendation } from './actions';

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  scope: 'That college is not in your district.',
  pii: 'That note looked like it contained an individual identifier. Evidence notes are group-level only.',
  type: 'That option is not valid.',
};

export default async function DistrictPage({ searchParams }: { searchParams: { error?: string; saved?: string } }) {
  const session = await requirePage(['DISTRICT']);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { districtId: true, district: { select: { name: true } } },
  });

  if (!user?.districtId) {
    return (
      <StaffShell title="District view" roleLabel="District nodal lead">
        <Alert variant="warning">This account is not linked to a district.</Alert>
      </StaffShell>
    );
  }

  const data = await loadDistrictDashboard(user.districtId);
  if (!data) {
    return (
      <StaffShell title="District view" roleLabel="District nodal lead">
        <Alert variant="warning">No colleges are set up for this district yet.</Alert>
      </StaffShell>
    );
  }

  const { dashboard, recommendations } = data;
  await recordAudit(session.user, 'dashboard.view', 'District', { districtId: user.districtId, wave: data.waveLabel });

  const pilotColleges = dashboard.colleges.filter((row) => !row.college.isComparison);

  return (
    <StaffShell
      title={`${dashboard.district.name} · district view`}
      subtitle={`Wave ${data.waveLabel}. Aggregates across pilot colleges, with small-cell suppression.`}
      roleLabel="District nodal lead"
      nav={[
        { href: '/district', label: 'District dashboard' },
        { href: '/district#gates', label: 'Scale gates' },
        { href: '/district#scorecards', label: 'Scorecards' },
      ]}
    >
      {searchParams.error && ERRORS[searchParams.error] ? (
        <Alert variant="warning">{ERRORS[searchParams.error]}</Alert>
      ) : null}
      {searchParams.saved ? <Alert variant="success">Saved.</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Pilot at a glance</CardTitle>
          <CardDescription>{NON_CAUSAL_DISCLAIMER}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Responses across pilot colleges">
            <MetricValue cell={dashboard.districtTotals.responses} format="count" />
          </StatCard>
          <StatCard label="Overall risk (lower is better)">
            <MetricValue cell={dashboard.districtTotals.overallRisk} format="score" />
          </StatCard>
          <StatCard label="Overall protective (higher is better)">
            <MetricValue cell={dashboard.districtTotals.overallProtective} format="score" />
          </StatCard>
          <StatCard label="Colleges in view">{dashboard.districtTotals.collegeCount}</StatCard>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Colleges</CardTitle>
          <CardDescription>
            Campuses are compared only where each cell meets n ≥ {dashboard.minCell}. One extra campus row is hidden
            when the district total would otherwise reveal a small campus by subtraction.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>College</TableHead>
                <TableHead>Wave</TableHead>
                <TableHead>Responses</TableHead>
                <TableHead>Participation</TableHead>
                <TableHead>Overall risk</TableHead>
                <TableHead>Overall protective</TableHead>
                <TableHead>Change</TableHead>
                <TableHead>Gates</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dashboard.colleges.map((row) => (
                <TableRow key={row.college.id}>
                  <TableCell>
                    <span className="font-medium text-ink">{row.college.name}</span>
                    {row.college.isComparison ? (
                      <Badge variant="outline" className="ml-1">
                        Comparison
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.wave.status === 'OPEN' ? 'default' : 'muted'}>{row.wave.label}</Badge>
                  </TableCell>
                  <TableCell>
                    <MetricValue cell={row.responses} format="count" />
                  </TableCell>
                  <TableCell>
                    <MetricValue cell={row.participation} format="pct" />
                  </TableCell>
                  <TableCell>
                    <MetricValue cell={row.overallRisk} format="score" />
                  </TableCell>
                  <TableCell>
                    <MetricValue cell={row.overallProtective} format="score" />
                  </TableCell>
                  <TableCell>
                    <div className="text-xs">
                      <span className="text-muted">Risk </span>
                      <MetricValue cell={row.changeRisk} format="points" />
                    </div>
                    <div className="text-xs">
                      <span className="text-muted">Protective </span>
                      <MetricValue cell={row.changeProtective} format="points" />
                    </div>
                  </TableCell>
                  <TableCell>
                    {row.gatesDone}/{row.gatesTotal}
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
          <CardTitle>Pilot vs comparison colleges</CardTitle>
          <CardDescription>
            {dashboard.comparison.available
              ? `${dashboard.comparison.pilotCount} pilot colleges and ${dashboard.comparison.comparisonCount} comparison colleges. Change is between the two most recent waves.`
              : 'No comparison college is flagged in this district.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {dashboard.comparison.available ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric</TableHead>
                  <TableHead>Pilot colleges</TableHead>
                  <TableHead>Comparison colleges</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dashboard.comparison.rows.map((row) => (
                  <TableRow key={row.metric}>
                    <TableCell>
                      <span className="font-medium text-ink">{row.metric}</span>
                      <span className="block text-xs text-muted">{row.note}</span>
                    </TableCell>
                    <TableCell>
                      <MetricValue cell={row.pilot} format="points" />
                    </TableCell>
                    <TableCell>
                      <MetricValue cell={row.comparison} format="points" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted">
              Flag a comparison college in the admin console to see a side-by-side view. Comparison colleges do not
              receive suggested actions.
            </p>
          )}
          <p className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-[#7a2a20]">
            {NON_CAUSAL_DISCLAIMER} Comparison colleges are not randomly assigned, so selection bias is likely.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Service capacity</CardTitle>
          <CardDescription>
            De-identified aggregate tallies reported by support centres. Counts, never persons. Small numbers are
            suppressed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dashboard.serviceCapacity.centres.length === 0 ? (
            <p className="text-sm text-muted">No service tallies have been reported yet.</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Centre</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Contacts</TableHead>
                    <TableHead>Via college hand-off</TableHead>
                    <TableHead>Follow-ups</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dashboard.serviceCapacity.centres.map((centre) => (
                    <TableRow key={`${centre.name}-${centre.period}`}>
                      <TableCell>
                        <span className="font-medium text-ink">{centre.name}</span>
                        <span className="block text-xs text-muted">
                          {centre.type}
                          {centre.isDemo ? ' · DEMO ENTRY, verify before use' : ''}
                        </span>
                      </TableCell>
                      <TableCell>{centre.period}</TableCell>
                      <TableCell>
                        <MetricValue cell={centre.contacts} format="count" />
                      </TableCell>
                      <TableCell>
                        <MetricValue cell={centre.viaCollegeHandoff} format="count" />
                      </TableCell>
                      <TableCell>
                        <MetricValue cell={centre.followUps} format="count" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {dashboard.serviceCapacity.totals ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <StatCard label="Contacts (pilot district)">
                    <MetricValue cell={dashboard.serviceCapacity.totals.contacts} format="count" />
                  </StatCard>
                  <StatCard label="Via college hand-off">
                    <MetricValue cell={dashboard.serviceCapacity.totals.viaCollegeHandoff} format="count" />
                  </StatCard>
                  <StatCard label="Follow-up sessions">
                    <MetricValue cell={dashboard.serviceCapacity.totals.followUps} format="count" />
                  </StatCard>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <div id="scorecards" className="space-y-4">
        <h2 className="text-xl font-bold">Scorecards by pilot college</h2>
        {pilotColleges.map((row) => (
          <details key={row.college.id} className="rounded-2xl border border-line bg-white p-4">
            <summary className="cursor-pointer text-sm font-semibold text-ink">
              {row.college.name} · {row.wave.label}
            </summary>
            <div className="mt-3">
              <Scorecard rows={row.scorecard} currentLabel={`${row.wave.label} current`} />
            </div>
          </details>
        ))}
      </div>

      <Card id="gates">
        <CardHeader>
          <CardTitle>Scale gates and recommendation</CardTitle>
          <CardDescription>
            The district lead updates each gate with evidence notes. The adapt / extend / stop recommendation is a manual
            decision field, not generated automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {recommendations.map((college) => (
            <div key={college.id} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-ink">{college.name}</h3>
                {college.recommendation ? (
                  <Badge>{college.recommendation}</Badge>
                ) : (
                  <Badge variant="muted">No recommendation yet</Badge>
                )}
              </div>
              <form action={updateGates} className="mt-3 space-y-3">
                <input type="hidden" name="collegeId" value={college.id} />
                {SCALE_GATES.map((gate) => {
                  const status = dashboard.gates
                    .find((entry) => entry.collegeId === college.id)
                    ?.gates.find((entry) => entry.key === gate.key);
                  return (
                    <div key={gate.key} className="grid gap-2 sm:grid-cols-[1fr_2fr] sm:items-start">
                      <label className="flex items-start gap-2 text-sm font-medium text-ink">
                        <input
                          type="checkbox"
                          name={`gate_${gate.key}`}
                          defaultChecked={status?.done ?? false}
                          className="mt-1 h-4 w-4 accent-[#1B5E43]"
                        />
                        <span>
                          {gate.label}
                          <span className="block text-xs font-normal text-muted">{gate.hint}</span>
                        </span>
                      </label>
                      <input
                        name={`evidence_${gate.key}`}
                        defaultValue={status?.evidence ?? ''}
                        maxLength={400}
                        placeholder="Evidence note (no individual details)"
                        aria-label={`Evidence for ${gate.label}`}
                        className="min-h-10 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  );
                })}
                <Button type="submit" size="sm">
                  Save gates
                </Button>
              </form>

              <form action={setRecommendation} className="mt-4 grid gap-2 border-t border-line pt-4 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
                <input type="hidden" name="collegeId" value={college.id} />
                <label className="text-sm">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">Recommendation</span>
                  <select
                    name="recommendation"
                    defaultValue={college.recommendation ?? ''}
                    className="min-h-10 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Not decided</option>
                    {ADAPT_EXTEND_STOP.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">Decision note</span>
                  <input
                    name="recommendationNote"
                    defaultValue={college.note ?? ''}
                    maxLength={400}
                    placeholder="Manual decision note (no individual details)"
                    className="min-h-10 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                  />
                </label>
                <Button type="submit" size="sm" variant="outline">
                  Save decision
                </Button>
              </form>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Core vs locally adaptable</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-primary-dark">Core (must stay consistent)</h3>
              <ul className="mt-2 space-y-1 text-xs text-body">
                {CORE_ELEMENTS.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-primary-dark">Local (adapt per college)</h3>
              <ul className="mt-2 space-y-1 text-xs text-body">
                {LOCAL_ELEMENTS.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Privacy guardrails on this page</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-body">
            <p>Minimum group size: n ≥ {dashboard.minCell}.</p>
            <p>Complementary suppression is applied to campus comparison counts.</p>
            <p>No individual answers, no raw rows and no exports.</p>
            <p>Service tallies are counts per period only.</p>
            <p className="text-muted">{dashboard.privacyNotice}</p>
          </CardContent>
        </Card>
      </div>
    </StaffShell>
  );
}
