'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePage } from '@/lib/session';
import { assertNoPII, cleanText, isOneOf, ValidationError } from '@/lib/validate';
import { recordAudit } from '@/lib/audit';
import { ADAPT_EXTEND_STOP, SCALE_GATES } from '@/lib/constants';

async function getDistrictScope() {
  const session = await requirePage(['DISTRICT']);
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { districtId: true } });
  if (!user?.districtId) redirect('/login');
  return { session, districtId: user.districtId };
}

async function assertCollegeInDistrict(collegeId: string, districtId: string) {
  const college = await prisma.college.findUnique({ where: { id: collegeId }, select: { districtId: true } });
  if (!college || college.districtId !== districtId) redirect('/district?error=scope');
}

export async function updateGates(formData: FormData) {
  const { session, districtId } = await getDistrictScope();
  const collegeId = cleanText(formData.get('collegeId'), 60);
  await assertCollegeInDistrict(collegeId, districtId);

  for (const gate of SCALE_GATES) {
    const done = formData.get(`gate_${gate.key}`) === 'on';
    const evidence = cleanText(formData.get(`evidence_${gate.key}`), 400);

    try {
      assertNoPII(evidence);
    } catch (error) {
      if (error instanceof ValidationError) redirect('/district?error=pii');
      throw error;
    }

    await prisma.gateStatus.upsert({
      where: { collegeId_gateKey: { collegeId, gateKey: gate.key } },
      create: { collegeId, gateKey: gate.key, done, evidence: evidence || null },
      update: { done, evidence: evidence || null },
    });
  }

  await recordAudit(session.user, 'gates.update', 'GateStatus', { collegeId });
  revalidatePath('/district');
  redirect('/district?saved=gates#gates');
}

export async function setRecommendation(formData: FormData) {
  const { session, districtId } = await getDistrictScope();
  const collegeId = cleanText(formData.get('collegeId'), 60);
  const recommendation = cleanText(formData.get('recommendation'), 20);
  const note = cleanText(formData.get('recommendationNote'), 400);
  await assertCollegeInDistrict(collegeId, districtId);

  if (recommendation && !isOneOf(recommendation, ADAPT_EXTEND_STOP.map((item) => item.key))) {
    redirect('/district?error=type#gates');
  }
  try {
    assertNoPII(note);
  } catch (error) {
    if (error instanceof ValidationError) redirect('/district?error=pii#gates');
    throw error;
  }

  await prisma.college.update({
    where: { id: collegeId },
    data: { recommendation: recommendation || null, recommendationNote: note || null },
  });
  await recordAudit(session.user, 'pilot.recommendation', 'College', { collegeId, recommendation });
  revalidatePath('/district');
  redirect('/district?saved=recommendation#gates');
}
