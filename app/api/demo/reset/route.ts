import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { seedDemoData } from '@/lib/demoSeed';
import { demoModeEnabled } from '@/lib/demo-mode';
import { requireApi } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Demo-only reset. Recreates the synthetic dataset. Opt-in with
 * SWAST_DEMO_MODE=on and restricted to an administrator session.
 */
export async function POST() {
  if (!demoModeEnabled()) {
    return NextResponse.json({ error: 'demo reset disabled' }, { status: 403 });
  }

  const { session, reason } = await requireApi(['ADMIN']);
  if (!session) {
    return NextResponse.json(
      { error: reason === 'unauthorized' ? 'sign in as an administrator first' : 'administrator role required' },
      { status: reason === 'unauthorized' ? 401 : 403 },
    );
  }

  const result = await seedDemoData(prisma);
  return NextResponse.json({ ok: true, ...result, note: 'SYNTHETIC DEMO DATA, NOT REAL STUDENTS' });
}
