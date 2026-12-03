import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { seedDemoData } from '@/lib/demoSeed';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Demo-only reset. Recreates the synthetic dataset. Set SWAST_DEMO_MODE=off
 * to disable. Never touches real data because this build has none.
 */
export async function POST() {
  if (process.env.SWAST_DEMO_MODE === 'off') {
    return NextResponse.json({ error: 'demo reset disabled' }, { status: 403 });
  }
  const result = await seedDemoData(prisma);
  return NextResponse.json({ ok: true, ...result, note: 'SYNTHETIC DEMO DATA, NOT REAL STUDENTS' });
}
