'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePage } from '@/lib/session';
import { clampInt, cleanText } from '@/lib/validate';
import { recordAudit } from '@/lib/audit';

export async function submitTally(formData: FormData) {
  const session = await requirePage(['CENTRE']);
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { centreId: true } });
  if (!user?.centreId) redirect('/login');

  const period = cleanText(formData.get('period'), 7);
  if (!/^\d{4}-\d{2}$/.test(period)) redirect('/centre?error=period');

  const contacts = clampInt(formData.get('contacts'), 0, 1_000_000, -1);
  const viaCollegeHandoff = clampInt(formData.get('viaCollegeHandoff'), 0, contacts, -1);
  const followUps = clampInt(formData.get('followUps'), 0, 1_000_000, -1);

  if (contacts < 0 || viaCollegeHandoff < 0 || followUps < 0) redirect('/centre?error=numbers');
  if (viaCollegeHandoff > contacts) redirect('/centre?error=handoff');

  await prisma.serviceTally.upsert({
    where: { centreId_period: { centreId: user.centreId, period } },
    create: {
      centreId: user.centreId,
      period,
      contacts,
      viaCollegeHandoff,
      followUps,
      submittedById: session.user.id,
    },
    update: { contacts, viaCollegeHandoff, followUps, submittedById: session.user.id },
  });

  await recordAudit(session.user, 'tally.submit', 'ServiceTally', { period, contacts });
  revalidatePath('/centre');
  redirect('/centre?saved=1');
}
