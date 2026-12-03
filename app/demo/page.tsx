import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { NON_CAUSAL_DISCLAIMER, NOT_DIAGNOSIS, SYNTHETIC_BANNER } from '@/lib/constants';
import { loadDemoScenario } from './actions';

export const dynamic = 'force-dynamic';

const STEPS = [
  {
    title: '1. A student takes the survey',
    body: 'Open the anonymous survey for Sahyadri Arts and Science College (T2). Read the privacy notice, tick consent, answer the sections. Nothing is stored in the browser.',
    action: { href: '/s/swast-c1-t2', label: 'Open the student survey' },
  },
  {
    title: '2. The aggregate appears — with suppression',
    body: 'Sign in as the college focal person. The dashboard shows group scores, the change vs T1, and clearly marks small groups as not shown. The 24+ age band is below the minimum group size, so one extra cell is hidden to stop subtraction.',
    action: { href: '/login', label: 'Sign in as focal.bengaluru@swast.demo' },
  },
  {
    title: '3. The college sees suggested actions',
    body: 'The rule table panel lists triggered suggestions with the reason and threshold. Suggestions are options, not orders, and a suppressed score never triggers a suggestion.',
    action: { href: '/college', label: 'Open the college dashboard' },
  },
  {
    title: '4. The college logs an action',
    body: 'Use “Plan this action” to prefill the action log, then save. The log blocks phone numbers, emails and long ID numbers because it must stay group-level.',
    action: { href: '/college#actions', label: 'Open the action log' },
  },
  {
    title: '5. The district reviews gates and the scorecard',
    body: 'Sign in as the district nodal lead to see campus comparison with complementary suppression, service capacity, the pilot scorecard and the manual adapt / extend / stop decision with evidence notes.',
    action: { href: '/district', label: 'Open the district view' },
  },
];

export default function DemoPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Badge variant="warning">{SYNTHETIC_BANNER}</Badge>
      <h1 className="mt-3 text-3xl font-bold">Guided 3-minute demo</h1>
      <p className="mt-2 max-w-2xl text-body">
        One path through the whole system: student survey, privacy suppression, matched support, action logging, district
        review and scale gates.
      </p>

      {searchParams.saved ? (
        <Alert variant="success" className="mt-4">
          Demo scenario reloaded: 3 districts, 6 colleges and 979 anonymous synthetic responses. Sign in again if a page
          asks you to.
        </Alert>
      ) : null}
      {searchParams.error === 'disabled' ? (
        <Alert variant="warning" className="mt-4">
          Demo reload is disabled in this environment.
        </Alert>
      ) : null}

      <div className="mt-6 space-y-4">
        {STEPS.map((step) => (
          <Card key={step.title}>
            <CardHeader>
              <CardTitle className="text-base">{step.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-body">{step.body}</p>
              <Button asChild size="sm" variant="outline">
                <Link href={step.action.href} className="no-underline">
                  {step.action.label}
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Demo accounts</CardTitle>
          <CardDescription>Password for every account: demo1234</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          {[
            ['College focal person', 'focal.bengaluru@swast.demo'],
            ['District nodal lead', 'district.bengaluru@swast.demo'],
            ['Service partner', 'centre.bengaluru@swast.demo'],
            ['Administrator', 'admin@swast.demo'],
          ].map(([role, email]) => (
            <div key={email} className="rounded-lg bg-canvas px-3 py-2">
              <p className="text-xs text-muted">{role}</p>
              <code>{email}</code>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>One-click reset</CardTitle>
          <CardDescription>
            Reloads the synthetic scenario. This deletes demo responses, colleges, centres and users and recreates them;
            it never touches anything outside this local demo database.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form action={loadDemoScenario}>
            <Button type="submit" variant="warning">
              Load demo scenario
            </Button>
          </form>
          <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-muted">{NON_CAUSAL_DISCLAIMER}</p>
          <p className="text-xs text-muted">{NOT_DIAGNOSIS}</p>
        </CardContent>
      </Card>
    </div>
  );
}
