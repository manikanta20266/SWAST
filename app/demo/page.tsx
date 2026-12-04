import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { NON_CAUSAL_DISCLAIMER, NOT_DIAGNOSIS, SYNTHETIC_BANNER } from '@/lib/constants';
import { demoAdminSession, demoModeEnabled } from '@/lib/demo-mode';
import { loadDemoScenario } from './actions';

export const dynamic = 'force-dynamic';

const STEPS = [
  // steps...
];

export default async function DemoPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const resetEnabled = demoModeEnabled();
  const resetAdmin = resetEnabled ? await demoAdminSession() : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Badge variant="warning">{SYNTHETIC_BANNER}</Badge>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Scenario reset (administrator only)</CardTitle>
          <CardDescription>
            Reloads the synthetic scenario. This deletes demo responses, colleges, centres and users and recreates them;
            it never touches anything outside this local demo database.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {resetAdmin ? (
            <form action={loadDemoScenario}>
              <Button type="submit" variant="warning">
                Load demo scenario
              </Button>
            </form>
          ) : resetEnabled ? (
            <Alert variant="info">
              Resetting the scenario is restricted to the administrator account. Sign in as admin@swast.demo
              (password demo1234) to reload it.
            </Alert>
          ) : (
            <Alert variant="warning">
              Demo reset is disabled in this environment. It runs only when SWAST_DEMO_MODE is set to "on" and an
              administrator is signed in.
            </Alert>
          )}
          <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-muted">{NON_CAUSAL_DISCLAIMER}</p>
          <p className="text-xs text-muted">{NOT_DIAGNOSIS}</p>
        </CardContent>
      </Card>
    </div>
  );
}