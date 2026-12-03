import Link from 'next/link';
import { ArrowRight, ClipboardList, HeartHandshake, LineChart, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NON_CAUSAL_DISCLAIMER, NOT_DIAGNOSIS } from '@/lib/constants';

const PILLARS = [
  {
    icon: ClipboardList,
    title: 'Anonymous measurement',
    body: 'Students aged 18+ answer a five-minute survey on risk and protective factors. No names, no logins, no device details, no cookies.',
  },
  {
    icon: HeartHandshake,
    title: 'Matched support',
    body: 'Group-level findings trigger suggested actions from a fixed rule table: peer-led skills, family connection, campus environment, service access.',
  },
  {
    icon: LineChart,
    title: 'Aggregate service tally',
    body: 'Support centres report de-identified counts per period — contacts, college hand-offs, follow-ups. Counts, never people.',
  },
  {
    icon: ShieldCheck,
    title: 'Review and learn',
    body: 'Dashboards compare change across waves, a pilot scorecard, and scale gates filled in by the district lead.',
  },
];

export default function HomePage() {
  return (
    <div>
      <section className="border-b border-line bg-gradient-to-b from-primary-soft/70 to-canvas">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <Badge variant="default">Karnataka pilot · locally governed</Badge>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight text-ink sm:text-5xl">
            Stronger support. Safer choices. Healthier futures.
          </h1>
          <p className="mt-4 max-w-2xl text-base text-body sm:text-lg">
            Project SWAST helps colleges understand student wellbeing at the group level and respond with support rather
            than surveillance. Students stay anonymous. Colleges get direction. Districts see whether the pilot is
            working well enough to adapt, extend or stop.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/s/swast-c1-t2">
                Take the demo survey <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/demo">Guided 3-minute demo</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link href="/login">Staff sign in</Link>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted">
            Need support now?{' '}
            <Link className="font-semibold text-primary" href="/help">
              See support options
            </Link>
            . {NOT_DIAGNOSIS}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-2xl font-bold">What it does</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {PILLARS.map((pillar) => (
            <Card key={pillar.title}>
              <CardHeader>
                <span className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <pillar.icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <CardTitle>{pillar.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-body">{pillar.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>What this is not</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>This is not a diagnosis, not medical advice, and not a clinical protocol.</p>
            <p>
              This is not surveillance and not enforcement. Campuses never see individual answers, and no role can
              export raw rows.
            </p>
            <p>
              Scope is alcohol, cannabis, inhalants and other substances. Support is navigation to existing services,
              including the national helpline 14446.
            </p>
            <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-muted">{NON_CAUSAL_DISCLAIMER}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>The privacy promise</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {[
                'No names, student IDs, emails, phone numbers or device identifiers in survey data.',
                'No link between a response and a person, session or device. Timestamps at day precision only.',
                'Any group smaller than the minimum cell size is suppressed — and complementary suppression stops deduction.',
                'Aggregates only. No raw-row export in the UI or the API.',
                'Staff actions are audited. Student activity is not monitored.',
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <Card className="border-primary/20 bg-primary-soft/50">
          <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-primary-dark">Want the short version?</h2>
              <p className="text-sm text-body">
                The guided demo follows one survey through privacy suppression, suggested actions and district review.
              </p>
            </div>
            <Button asChild>
              <Link href="/demo">Open the demo walkthrough</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
