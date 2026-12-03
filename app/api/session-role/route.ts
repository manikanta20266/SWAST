import { NextResponse } from 'next/server';
import { getStaffSession } from '@/lib/session';

export async function GET() {
  const session = await getStaffSession();
  return NextResponse.json(
    { role: session?.user.role ?? null },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
