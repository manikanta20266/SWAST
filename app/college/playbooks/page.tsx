import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StaffShell } from '@/components/staff-shell';
import { NON_CAUSAL_DISCLAIMER } from '@/lib/constants';
import { PLAYBOOKS, playbookTargetLabels } from '@/lib/playbooks';
import { requirePage } from '@/lib/session';
import { PrintButton } from '@/components/print-button';

export default async function PlaybooksPage() {
  await requirePage(['FOCAL']);

  return (
    <StaffShell
      title="Prevention playbooks"
      roleLabel="College focal person"
      nav={[
        { href: '/college', label: 'Dashboard' },
        { href: '/college/waves', label: 'Waves and QR link' },
        { href: '/college/playbooks', label: 'Playbooks' },
        { href: '/demo', label: 'Demo guide' },
      ]}
    >
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Four action areas</CardTitle>
              <CardDescription>
                Each playbook is a group-level programme with an agenda, materials, safeguards and success signals.
                Record only counts: no names, student IDs or individual answers.
              </CardDescription>
            </div>
            <PrintButton label="Print playbooks" />
          </div>
        </CardHeader>
        <CardContent>
          <nav aria-label="Playbooks" className="flex flex-wrap gap-2">
            {PLAYBOOKS.map((playbook) => (
              <a
                key={playbook.actionType}
                href={`#${playbook.actionType}`}
                className="rounded-full border border-line px-3 py-1 text-sm font-semibold text-primary hover:border-primary"
              >
                {playbook.title}
              </a>
            ))}
          </nav>
          <p className="mt-4 text-xs text-muted">{NON_CAUSAL_DISCLAIMER}</p>
        </CardContent>
      </Card>

      {PLAYBOOKS.map((playbook) => (
        <section key={playbook.actionType} id={playbook.actionType} className="scroll-mt-24 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{playbook.actionType.replace(/_/g, ' ')}</Badge>
                <Badge variant="muted">{playbook.totalMinutes} minutes total</Badge>
              </div>
              <CardTitle className="mt-1">{playbook.title}</CardTitle>
              <CardDescription>{playbook.tagline}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-body">{playbook.summary}</p>

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-canvas px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Format</dt>
                  <dd className="mt-0.5">{playbook.format}</dd>
                </div>
                <div className="rounded-lg bg-canvas px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Group size</dt>
                  <dd className="mt-0.5">{playbook.groupSize}</dd>
                </div>
                <div className="rounded-lg bg-canvas px-3 py-2 sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Survey indicators this is meant to move
                  </dt>
                  <dd className="mt-0.5">{playbookTargetLabels(playbook).join(', ')}</dd>
                </div>
              </dl>

              <div>
                <h3 className="text-sm font-bold text-ink">Session plan</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Session</TableHead>
                      <TableHead>Agenda item</TableHead>
                      <TableHead className="text-right">Minutes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {playbook.sessionStructure.map((session, index) => (
                      <TableRow key={`${session.label}-${index}`}>
                        <TableCell className="align-top text-xs text-muted">{session.label}</TableCell>
                        <TableCell>{session.item}</TableCell>
                        <TableCell className="tabular-nums">{session.minutes}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h3 className="text-sm font-bold text-ink">Materials</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-body">
                    {playbook.materials.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">Facilitator instructions</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-body">
                    {playbook.facilitatorInstructions.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">When someone asks for help</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-body">
                    {playbook.helpSeeking.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">Safeguards</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-body">
                    {playbook.safeguards.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {playbook.walkthroughChecklist.length > 0 ? (
                <div>
                  <h3 className="text-sm font-bold text-ink">Walkthrough checklist</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-body">
                    {playbook.walkthroughChecklist.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div>
                <h3 className="text-sm font-bold text-ink">Success signals</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-body">
                  {playbook.successSignals.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </section>
      ))}

      <p>
        <Link href="/college/plan" className="font-semibold text-primary underline underline-offset-4">
          Back to the 90-day plan
        </Link>
      </p>
    </StaffShell>
  );
}