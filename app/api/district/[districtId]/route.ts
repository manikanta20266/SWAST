import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { loadDistrictDashboard } from '@/lib/loaders';
import { assertNoSmallCells } from '@/lib/privacy';
import { requireApi } from '@/lib/session';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store' } as const;

/** Aggregate-only district API. Aggregates only, never raw rows. */
export async function GET(_request: Request, { params }: { params: { districtId: string } }) {
  const { session, reason } = await requireApi(['DISTRICT', 'ADMIN']);
  if (!session) {
    return NextResponse.json({ error: reason }, { status: reason === 'forbidden' ? 403 : 401, headers: HEADERS });
  }

  if (session.user.role === 'DISTRICT') {
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { districtId: true } });
    if (user?.districtId !== params.districtId) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: HEADERS });
    }
  }

  const data = await loadDistrictDashboard(params.districtId);
  if (!data) return NextResponse.json({ error: 'not found' }, { status: 404, headers: HEADERS });

  try {
    assertNoSmallCells(data.dashboard, data.dashboard.minCell);
  } catch {
    return NextResponse.json({ error: 'aggregate unavailable' }, { status: 500, headers: HEADERS });
  }

  return NextResponse.json(data.dashboard, { headers: HEADERS });
}
