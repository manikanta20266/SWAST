import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PrintButton } from '@/components/print-button';
import { StaffShell } from '@/components/staff-shell';
import { HELPLINE_LABEL, NON_CAUSAL_DISCLAIMER } from '@/lib/constants';
import { PLAYBOOKS, playbookTargetLabels, type Playbook } from '@/lib/playbooks';
import { requirePage } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Prevention playbooks',
};

function TextList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-sm text-ink">{value}</dd>
    </div>
  );
}

function PlaybookSection({ playbook }: { playbook: Playbook }) {
  const labels = playbookTargetLabels(playbook);

  return (
    <section id={playbook.actionType} className="scroll-mt-24 space-y-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-xl">{playbook.title}</CardTitle>
            <Badge variant="outline">{playbook.actionType}</Badge>
          </div>
          <CardDescription>{playbook.tagline}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm text-ink">{playbook.summary}</p>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Format" value={playbook.format} />
            <Detail label="Group size" value={playbook.groupSize} />
            <Detail label="Total contact time" value={`${playbook.totalMinutes} minutes`} />
            <Detail label="Indicators this should move" value={labels.join(' · ')} />
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Session structure</CardTitle>
          <CardDescription>Agenda items and timings a facilitator can follow as written.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Session</TableHead>
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Minutes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {playbook.sessionStructure.map((session, index) => (
                <TableRow key={`${session.label}-${index}`}>
                  <TableCell className="whitespace-nowrap font-semibold text-ink">{session.label}</TableCell>
                  <TableCell>{session.item}</TableCell>
                  <TableCell className="text-right tabular-nums">{session.minutes}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Materials</CardTitle>
          </CardHeader>
          <CardContent>
            <TextList items={playbook.materials} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">How to run it</CardTitle>
          </CardHeader>
          <CardContent>
            <TextList items={playbook.facilitatorInstructions} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">If someone asks for help</CardTitle>
            <CardDescription>{HELPLINE_LABEL}, free and confidential.</CardDescription>
          </CardHeader>
          <CardContent>
            <TextList items={playbook.helpSeeking} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Safeguards</CardTitle>
          </CardHeader>
          <CardContent>
            <TextList items={playbook.safeguards} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Success signals</CardTitle>
          <CardDescription>What to check at the next wave. Change is descriptive, not proof of cause.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <TextList items={playbook.successSignals} />
          {playbook.walkthroughChecklist.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-ink">Walkthrough checklist</p>
              <TextList items={playbook.walkthroughChecklist} />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}

export default async function PlaybooksPage() {
  await requirePage(['FOCAL']);

  return (
    <StaffShell
      title="Prevention playbooks"
      subtitle="Ready-to-run group programmes for each suggested action. Programme content, not clinical protocols."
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
        <PlaybookSection key={playbook.actionType} playbook={playbook} />
      ))}
    </StaffShell>
  );
}
