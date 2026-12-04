import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { seedDemoData } from '@/lib/demoSeed';
import { demoAdminSession, demoModeEnabled } from '@/lib/demo-mode';

export async function loadDemoScenario() {
  if (!demoModeEnabled()) redirect('/demo?error=disabled');
  const session = await demoAdminSession();
  if (!session) redirect('/login?error=role');
  await seedDemoData(prisma);
  revalidatePath('/', 'layout');
  redirect('/demo?saved=1');
}
