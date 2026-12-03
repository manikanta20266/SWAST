import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoginForm } from './login-form';

const DEMO_ACCOUNTS = [
  { email: 'admin@swast.demo', role: 'Admin' },
  { email: 'focal.bengaluru@swast.demo', role: 'College focal person' },
  { email: 'district.bengaluru@swast.demo', role: 'District nodal lead' },
  { email: 'centre.bengaluru@swast.demo', role: 'Service partner / centre' },
];

export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">Staff sign in</h1>
      <p className="mt-2 text-sm text-body">
        Students never sign in and never have accounts. Staff roles are limited to college focal persons, district nodal
        leads, service partners and administrators.
      </p>
      {searchParams.error === 'role' ? (
        <p className="mt-4 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-[#7a2a20]">
          That account does not have access to that area.
        </p>
      ) : null}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-base">Demo accounts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-muted">
            Password for every seeded account: <code className="rounded bg-canvas px-1.5 py-0.5">demo1234</code>
          </p>
          <ul className="space-y-1">
            {DEMO_ACCOUNTS.map((account) => (
              <li key={account.email} className="flex flex-wrap justify-between gap-2 rounded-lg bg-canvas px-3 py-2">
                <code className="text-ink">{account.email}</code>
                <span className="text-xs text-muted">{account.role}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">
            Also seeded: focal.tech@swast.demo, focal.mysuru@swast.demo, focal.dharwad@swast.demo,
            district.mysuru@swast.demo, centre.mysuru@swast.demo.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
