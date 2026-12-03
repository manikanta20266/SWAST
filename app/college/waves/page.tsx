import { headers } from 'next/headers';
import QRCode from 'qrcode';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StaffShell } from '@/components/staff-shell';
import { prisma } from '@/lib/db';
import { loadCollegeWaves } from '@/lib/loaders';
import { recordAudit } from '@/lib/audit';
import { requirePage } from '@/lib/session';
import { closeWave } from '../actions';

export const dynamic = 'force-dynamic';

export default async function WavesPage({ searchParams }: { searchParams: { error?: string; saved?: string } }) {
  const session = await requirePage(['FOCAL']);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { collegeId: true, college: { select: { name: true } } },
  });

  if (!user?.collegeId) {
    return (
      <StaffShell title="Waves" roleLabel="College focal person">
        <Alert variant="warning">This account is not linked to a college.</Alert>
      </StaffShell>
    );
  }

  const data = await loadCollegeWaves(user.collegeId);
  await recordAudit(session.user, 'wave.view', 'College', { collegeId: user.collegeId });

  const host = headers().get('host') ?? 'localhost:3000';
  const protocol = host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https';
  const openWave = data.waves.find((wave) => wave.status === 'OPEN');
  const surveyUrl = openWave ? `${protocol}://${host}/s/${openWave.token}` : null;
  const qrSvg = surveyUrl
    ? await QRCode.toString(surveyUrl, {
        type: 'svg',
        margin: 1,
        width: 220,
        color: { dark: '#1B5E43', light: '#FFFFFF' },
      })
    : null;

  return (
    <StaffShell
      title={`${user.college?.name ?? 'College'} · waves`}
      subtitle="Each wave has its own rotating token. A token identifies the college and wave only."
      roleLabel="College focal person"
      nav={[
        { href: '/college', label: 'Dashboard' },
        { href: '/college/waves', label: 'Waves and QR link' },
      ]}
    >
      {searchParams.error === 'scope' ? <Alert variant="warning">That wave does not belong to your college.</Alert> : null}
      {searchParams.error === 'closed' ? <Alert variant="info">That wave is already closed.</Alert> : null}
      {searchParams.saved === 'closed' ? (
        <Alert variant="success">Wave closed. Group-level aggregates were stored, and raw responses can now be deleted by the retention job.</Alert>
      ) : null}

      {openWave && surveyUrl && qrSvg ? (
        <Card>
          <CardHeader>
            <CardTitle>Open wave: {openWave.label}</CardTitle>
            <CardDescription>
              Print this QR code or share the link. Students never log in. The token tells the survey which college and
              wave the answers belong to, nothing else.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-[220px_1fr]">
            <div
              className="rounded-xl border border-line bg-white p-3"
              aria-label={`QR code for the ${openWave.label} survey link`}
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Survey link</p>
                <p className="mt-1 break-all rounded-lg bg-canvas px-3 py-2 text-sm">{surveyUrl}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Token</p>
                <code className="mt-1 block rounded-lg bg-canvas px-3 py-2 text-sm">{openWave.token}</code>
              </div>
              <form action={closeWave}>
                <input type="hidden" name="waveId" value={openWave.id} />
                <Button type="submit" variant="warning">
                  Close wave and store aggregate
                </Button>
              </form>
              <p className="text-xs text-muted">
                Closing stores a group-level snapshot. Raw responses are then deleted by the retention job after the
                configured number of days.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Alert variant="info">No wave is currently open. An administrator can open or create one.</Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All waves</CardTitle>
          <CardDescription>Response counts below the minimum group size are not shown.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Wave</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Responses</TableHead>
                <TableHead>Opened</TableHead>
                <TableHead>Closed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.waves.map((wave) => (
                <TableRow key={wave.id}>
                  <TableCell className="font-semibold text-ink">{wave.label}</TableCell>
                  <TableCell>
                    <Badge variant={wave.status === 'OPEN' ? 'default' : 'muted'}>{wave.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {wave.responsesSuppressed ? (
                      <span className="text-xs italic text-muted">Not shown (group too small)</span>
                    ) : (
                      <span className="tabular-nums">{wave.responses}</span>
                    )}
                  </TableCell>
                  <TableCell>{wave.openedAt ? wave.openedAt.toISOString().slice(0, 10) : '—'}</TableCell>
                  <TableCell>{wave.closedAt ? wave.closedAt.toISOString().slice(0, 10) : '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </StaffShell>
  );
}
