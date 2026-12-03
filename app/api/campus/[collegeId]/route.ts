import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { loadCollegeDashboard } from '@/lib/loaders';
import { assertNoSmallCells } from '@/lib/privacy';
import { requireApi } from '@/lib/session';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store' } as const;

/** Aggregate-only campus API. Returns no individual records and no identifiers. */
export async function GET(_request: Request, { params }: { params: { collegeId: string } }) {
  const { session, reason } = await requireApi(['FOCAL', 'DISTRICT', 'ADMIN']);
  if (!session) {
    return NextResponse.json({ error: reason }, { status: reason === 'forbidden' ? 403 : 401, headers: HEADERS });
  }

  if (session.user.role === 'FOCAL') {
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { collegeId: true } });
    if (user?.collegeId !== params.collegeId) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: HEADERS });
    }
  }

  if (session.user.role === 'DISTRICT') {
    const [user, college] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { districtId: true } }),
      prisma.college.findUnique({ where: { id: params.collegeId }, select: { districtId: true } }),
    ]);
    if (!college || user?.districtId !== college.districtId) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: HEADERS });
    }
  }

  const data = await loadCollegeDashboard(params.collegeId);
  if (!data) return NextResponse.json({ error: 'not found' }, { status: 404, headers: HEADERS });

  try {
    assertNoSmallCells(data.dashboard, data.dashboard.dataQuality.minCell);
  } catch {
    // A guardrail failure must never leak a payload.
    return NextResponse.json({ error: 'aggregate unavailable' }, { status: 500, headers: HEADERS });
  }

  return NextResponse.json(data.dashboard, { headers: HEADERS });
}
