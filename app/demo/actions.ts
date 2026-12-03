'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { seedDemoData } from '@/lib/demoSeed';

export async function loadDemoScenario() {
  if (process.env.SWAST_DEMO_MODE === 'off') redirect('/demo?error=disabled');
  await seedDemoData(prisma);
  revalidatePath('/', 'layout');
  redirect('/demo?saved=1');
}
