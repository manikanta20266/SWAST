import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StaffShell } from '@/components/staff-shell';
import { prisma } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { parseConditions } from '@/lib/rules';
import { requirePage } from '@/lib/session';
import { ABSOLUTE_MIN_CELL } from '@/lib/privacy';
import {
  createCollege,
  createDistrict,
  createUser,
  createWave,
  runRetentionNow,
  saveRule,
  saveSettings,
  setComparison,
  setWaveStatus,
  toggleQuestion,
} from './actions';

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  name: 'Please enter a name of at least two characters.',
  district: 'Please choose a district.',
  college: 'Please choose a college.',
  centre: 'Please choose a centre.',
  email: 'Please enter a valid email address.',
  emailexists: 'That email already has an account.',
  password: 'The password must be at least 8 characters.',
  role: 'Please choose a valid role.',
  wave: 'Please choose a valid wave label (for example T1).',
  waveexists: 'That college already has a wave with that label.',
  waveopen: 'Close the open wave before creating another one.',
  waveclosed: 'That wave is already closed.',
  rule: 'That rule could not be found.',
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: { error?: string; saved?: string; deleted?: string };
}) {
  const session = await requirePage(['ADMIN']);
  const settings = await getSettings();
  const [districts, colleges, centres, waves, users, rules, questions, auditLogs] = await Promise.all([
    prisma.district.findMany({ orderBy: { name: 'asc' } }),
    prisma.college.findMany({ orderBy: { name: 'asc' }, include: { district: { select: { name: true } } } }),
    prisma.serviceDirectoryEntry.findMany({ orderBy: { name: 'asc' }, include: { district: { select: { name: true } } } }),
    prisma.wave.findMany({
      orderBy: [{ college: { name: 'asc' } }, { label: 'asc' }],
      include: { college: { select: { name: true } }, _count: { select: { responses: true } } },
    }),
    prisma.user.findMany({ orderBy: { role: 'asc' }, include: { district: { select: { name: true } } } }),
    prisma.ruleTableEntry.findMany({ orderBy: { order: 'asc' } }),
    prisma.question.findMany({ orderBy: { order: 'asc' } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 40, include: { actor: { select: { email: true } } } }),
  ]);

  const responseTotal = await prisma.response.count();

  return (
    <StaffShell
      title="Admin console"
      subtitle="Configure districts, colleges, waves, users, the question bank and the rule table. Every change is audited."
      roleLabel={`Administrator (${session.user.email ?? ''})`}
      nav={[
        { href: '/admin', label: 'Admin home' },
        { href: '/admin#setup', label: 'Setup' },
        { href: '/admin#rules', label: 'Rule table' },
        { href: '/admin#retention', label: 'Retention' },
        { href: '/admin#audit', label: 'Audit log' },
      ]}
    >
      {searchParams.error && ERRORS[searchParams.error] ? (
        <Alert variant="warning">{ERRORS[searchParams.error]}</Alert>
      ) : null}
      {searchParams.saved ? (
        <Alert variant="success">
          Saved.
          {searchParams.saved === 'retention' && searchParams.deleted
            ? ` Raw responses deleted: ${searchParams.deleted}. Wave aggregates were kept.`
            : ''}
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Privacy settings</CardTitle>
          <CardDescription>
            Minimum group size cannot be set below {ABSOLUTE_MIN_CELL}. Lowering it weakens privacy protection.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveSettings} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="minCell">Minimum group size (MIN_CELL)</Label>
              <Input id="minCell" name="minCell" type="number" min={ABSOLUTE_MIN_CELL} max={500} defaultValue={settings.minCell} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="retentionDays">Retention days after a closed, aggregated wave</Label>
              <Input id="retentionDays" name="retentionDays" type="number" min={30} max={3650} defaultValue={settings.retentionDays} />
            </div>
            <Button type="submit">Save settings</Button>
          </form>
        </CardContent>
      </Card>

      <div id="setup" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Districts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form action={createDistrict} className="flex flex-wrap items-end gap-2">
              <div className="min-w-[12rem] flex-1 space-y-1.5">
                <Label htmlFor="district-name">New district name</Label>
                <Input id="district-name" name="name" maxLength={80} required />
              </div>
              <Button type="submit" variant="outline">
                Add district
              </Button>
            </form>
            <ul className="space-y-1 text-sm">
              {districts.map((district) => (
                <li key={district.id} className="flex justify-between gap-2 rounded-lg bg-canvas px-3 py-2">
                  <span>{district.name}</span>
                  <span className="text-xs text-muted">{district.state}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Colleges</CardTitle>
            <CardDescription>Creating a college also opens its first T0 wave.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form action={createCollege} className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="college-name">College name</Label>
                <Input id="college-name" name="name" maxLength={120} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="college-district">District</Label>
                <Select id="college-district" name="districtId" required>
                  <option value="">Choose…</option>
                  {districts.map((district) => (
                    <option key={district.id} value={district.id}>
                      {district.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="enrolled">Enrolled count</Label>
                <Input id="enrolled" name="enrolledCount" type="number" min={0} defaultValue={300} />
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" name="isComparison" className="h-4 w-4 accent-[#1B5E43]" />
                Flag as comparison college (no suggested actions)
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" variant="outline">
                  Add college
                </Button>
              </div>
            </form>

            <div className="space-y-2">
              {colleges.map((college) => (
                <div key={college.id} className="rounded-lg border border-line px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink">{college.name}</span>
                    <Badge variant={college.isComparison ? 'warning' : 'default'}>
                      {college.isComparison ? 'Comparison' : 'Pilot'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {college.district.name} · enrolled {college.enrolledCount}
                  </p>
                  <form action={setComparison} className="mt-2 flex items-center gap-2">
                    <input type="hidden" name="collegeId" value={college.id} />
                    <input type="hidden" name="isComparison" value={college.isComparison ? 'off' : 'on'} />
                    <Button type="submit" size="sm" variant="ghost">
                      {college.isComparison ? 'Remove comparison flag' : 'Mark as comparison college'}
                    </Button>
                  </form>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Waves and tokens</CardTitle>
          <CardDescription>
            Each wave has its own rotating random token. Only one wave per college should be open at a time.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={createWave} className="flex flex-wrap items-end gap-2">
            <div className="min-w-[14rem] flex-1 space-y-1.5">
              <Label htmlFor="wave-college">College</Label>
              <Select id="wave-college" name="collegeId" required>
                <option value="">Choose…</option>
                {colleges.map((college) => (
                  <option key={college.id} value={college.id}>
                    {college.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-24 space-y-1.5">
              <Label htmlFor="wave-label">Label</Label>
              <Input id="wave-label" name="label" maxLength={5} placeholder="T3" required />
            </div>
            <Button type="submit" variant="outline">
              Create and open wave
            </Button>
          </form>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>College</TableHead>
                <TableHead>Wave</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Token</TableHead>
                <TableHead>Responses</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {waves.map((wave) => (
                <TableRow key={wave.id}>
                  <TableCell>{wave.college.name}</TableCell>
                  <TableCell className="font-semibold">{wave.label}</TableCell>
                  <TableCell>
                    <Badge variant={wave.status === 'OPEN' ? 'default' : 'muted'}>{wave.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <code className="text-xs">{wave.token}</code>
                  </TableCell>
                  <TableCell className="text-xs text-muted">
                    {wave._count.responses < settings.minCell ? 'Not shown' : wave._count.responses}
                  </TableCell>
                  <TableCell>
                    <form action={setWaveStatus}>
                      <input type="hidden" name="waveId" value={wave.id} />
                      <input type="hidden" name="action" value={wave.status === 'OPEN' ? 'close' : 'open'} />
                      <Button type="submit" size="sm" variant="outline">
                        {wave.status === 'OPEN' ? 'Close and aggregate' : 'Reopen'}
                      </Button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Staff users</CardTitle>
          <CardDescription>Students never have accounts. Each role is scoped to one college, district or centre.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={createUser} className="grid gap-2 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="user-email">Email</Label>
              <Input id="user-email" name="email" type="email" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-name">Name</Label>
              <Input id="user-name" name="name" maxLength={80} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-role">Role</Label>
              <Select id="user-role" name="role" defaultValue="FOCAL">
                <option value="FOCAL">College focal person</option>
                <option value="DISTRICT">District nodal lead</option>
                <option value="CENTRE">Service partner</option>
                <option value="ADMIN">Administrator</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-district">District (DISTRICT role)</Label>
              <Select id="user-district" name="districtId">
                <option value="">—</option>
                {districts.map((district) => (
                  <option key={district.id} value={district.id}>
                    {district.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-college">College (FOCAL role)</Label>
              <Select id="user-college" name="collegeId">
                <option value="">—</option>
                {colleges.map((college) => (
                  <option key={college.id} value={college.id}>
                    {college.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-centre">Centre (CENTRE role)</Label>
              <Select id="user-centre" name="centreId">
                <option value="">—</option>
                {centres.map((centre) => (
                  <option key={centre.id} value={centre.id}>
                    {centre.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="user-password">Initial password (min 8 characters)</Label>
              <Input id="user-password" name="password" type="password" minLength={8} required />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" variant="outline">
                Add user
              </Button>
            </div>
          </form>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Scope</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="text-xs">{user.email}</TableCell>
                  <TableCell>{user.name}</TableCell>
                  <TableCell>{user.role}</TableCell>
                  <TableCell className="text-xs text-muted">
                    {user.district?.name ?? (user.collegeId ? 'College linked' : user.centreId ? 'Centre linked' : 'Statewide')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card id="rules">
        <CardHeader>
          <CardTitle>Rule table</CardTitle>
          <CardDescription>
            Conditions within a rule are OR-ed. Thresholds compare 0-100 scores; risk indicators are worse when high,
            protective indicators are worse when low. A rule never fires on a suppressed score.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {rules.map((rule) => {
            const conditions = parseConditions(rule.conditions);
            return (
              <form key={rule.id} action={saveRule} className="rounded-xl border border-line p-3">
                <input type="hidden" name="id" value={rule.id} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">{rule.title}</h3>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" name="enabled" defaultChecked={rule.enabled} className="h-4 w-4 accent-[#1B5E43]" />
                    Enabled
                  </label>
                </div>
                <p className="mt-1 text-xs text-muted">{rule.body}</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {conditions.map((condition, index) => (
                    <label key={`${rule.id}-${index}`} className="text-xs">
                      <span className="block text-muted">
                        {condition.indicator} · {condition.direction} · {condition.comparator} threshold
                      </span>
                      <Input
                        name={`threshold_${index}`}
                        type="number"
                        min={0}
                        max={100}
                        defaultValue={condition.threshold}
                        className="mt-1 h-9 w-24 text-sm"
                      />
                    </label>
                  ))}
                </div>
                <Button type="submit" size="sm" variant="outline" className="mt-2">
                  Save rule
                </Button>
              </form>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Question bank</CardTitle>
          <CardDescription>
            Deactivating an item removes it from the survey and from scoring. Wording lives in the i18n files so it can be
            reviewed and translated together.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Factor</TableHead>
                <TableHead>Sensitive</TableHead>
                <TableHead>Active</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {questions.map((question) => (
                <TableRow key={question.id}>
                  <TableCell className="text-xs">{question.id}</TableCell>
                  <TableCell>{question.section}</TableCell>
                  <TableCell>{question.factor}</TableCell>
                  <TableCell>{question.sensitive ? 'Yes' : 'No'}</TableCell>
                  <TableCell>
                    <form action={toggleQuestion}>
                      <input type="hidden" name="id" value={question.id} />
                      <input type="hidden" name="active" value={String(!question.active)} />
                      <Button type="submit" size="sm" variant={question.active ? 'outline' : 'ghost'}>
                        {question.active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card id="retention">
        <CardHeader>
          <CardTitle>Retention and deletion</CardTitle>
          <CardDescription>
            Raw responses are deleted {settings.retentionDays} days after a wave was closed and aggregated. Aggregates are
            stored as wave snapshots and persist. Auditing records the run, never the data.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-4">
          <form action={runRetentionNow}>
            <Button type="submit" variant="warning">
              Run retention job now
            </Button>
          </form>
          <p className="text-sm text-muted">
            Raw responses currently stored: <strong className="text-ink">{responseTotal}</strong>
          </p>
          <p className="text-xs text-muted">
            Also available from the command line: <code className="rounded bg-canvas px-1.5 py-0.5">npm run retention</code>
          </p>
        </CardContent>
      </Card>

      <Card id="audit">
        <CardHeader>
          <CardTitle>Audit log (staff actions only)</CardTitle>
          <CardDescription>Who viewed which dashboard and who changed which setting. Students are never audited.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Meta</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditLogs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap text-xs">{log.createdAt.toISOString().slice(0, 16).replace('T', ' ')}</TableCell>
                  <TableCell className="text-xs">{log.actor?.email ?? log.actorRole}</TableCell>
                  <TableCell className="text-xs">{log.action}</TableCell>
                  <TableCell className="text-xs">{log.entity ?? '—'}</TableCell>
                  <TableCell className="max-w-[16rem] break-words text-xs text-muted">{log.meta ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </StaffShell>
  );
}
