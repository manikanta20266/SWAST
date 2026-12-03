'use server';

import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePage } from '@/lib/session';
import { clampInt, cleanText, isOneOf } from '@/lib/validate';
import { updateSettings } from '@/lib/settings';
import { runRetention } from '@/lib/retention';
import { recordAudit } from '@/lib/audit';
import { parseConditions } from '@/lib/rules';
import { summariseWave } from '@/lib/summary';
import { toResponseRow } from '@/lib/rows';

async function getAdmin() {
  const session = await requirePage(['ADMIN']);
  return session;
}

export async function saveSettings(formData: FormData) {
  const session = await getAdmin();
  const minCell = clampInt(formData.get('minCell'), 10, 500, 20);
  const retentionDays = clampInt(formData.get('retentionDays'), 30, 3650, 180);
  await updateSettings({ minCell, retentionDays });
  await recordAudit(session.user, 'settings.update', 'Settings', { minCell, retentionDays });
  revalidatePath('/admin');
  redirect('/admin?saved=settings');
}

export async function createDistrict(formData: FormData) {
  const session = await getAdmin();
  const name = cleanText(formData.get('name'), 80);
  if (name.length < 2) redirect('/admin?error=name');
  await prisma.district.create({ data: { name } });
  await recordAudit(session.user, 'district.create', 'District', { name });
  revalidatePath('/admin');
  redirect('/admin?saved=district');
}

export async function createCollege(formData: FormData) {
  const session = await getAdmin();
  const name = cleanText(formData.get('name'), 120);
  const districtId = cleanText(formData.get('districtId'), 60);
  const enrolledCount = clampInt(formData.get('enrolledCount'), 0, 1_000_000, 0);
  const isComparison = formData.get('isComparison') === 'on';

  if (name.length < 2) redirect('/admin?error=name');
  const district = await prisma.district.findUnique({ where: { id: districtId }, select: { id: true } });
  if (!district) redirect('/admin?error=district');

  const college = await prisma.college.create({ data: { name, districtId, enrolledCount, isComparison } });
  await prisma.wave.create({
    data: {
      collegeId: college.id,
      label: 'T0',
      status: 'OPEN',
      token: randomBytes(9).toString('base64url'),
      openedAt: new Date(),
    },
  });
  await recordAudit(session.user, 'college.create', 'College', { collegeId: college.id, isComparison });
  revalidatePath('/admin');
  redirect('/admin?saved=college');
}

export async function setComparison(formData: FormData) {
  const session = await getAdmin();
  const collegeId = cleanText(formData.get('collegeId'), 60);
  const isComparison = formData.get('isComparison') === 'on';
  await prisma.college.update({ where: { id: collegeId }, data: { isComparison } });
  await recordAudit(session.user, 'college.comparison', 'College', { collegeId, isComparison });
  revalidatePath('/admin');
  redirect('/admin?saved=comparison');
}

export async function createWave(formData: FormData) {
  const session = await getAdmin();
  const collegeId = cleanText(formData.get('collegeId'), 60);
  const label = cleanText(formData.get('label'), 5);
  if (!/^T\d$/.test(label)) redirect('/admin?error=wave');
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    select: { id: true, waves: { select: { label: true, status: true } } },
  });
  if (!college) redirect('/admin?error=college');
  if (college.waves.some((wave) => wave.label === label)) redirect('/admin?error=waveexists');
  if (college.waves.some((wave) => wave.status === 'OPEN')) redirect('/admin?error=waveopen');

  const wave = await prisma.wave.create({
    data: {
      collegeId,
      label,
      status: 'OPEN',
      token: randomBytes(9).toString('base64url'),
      openedAt: new Date(),
    },
  });
  await recordAudit(session.user, 'wave.create', 'Wave', { waveId: wave.id, label });
  revalidatePath('/admin');
  redirect('/admin?saved=wave');
}

export async function setWaveStatus(formData: FormData) {
  const session = await getAdmin();
  const waveId = cleanText(formData.get('waveId'), 60);
  const action = cleanText(formData.get('action'), 10);
  const wave = await prisma.wave.findUnique({ where: { id: waveId } });
  if (!wave) redirect('/admin?error=wave');

  if (action === 'close') {
    if (wave.status === 'CLOSED') redirect('/admin?error=waveclosed');
    const rows = await prisma.response.findMany({
      where: { waveId },
      select: { ageBand: true, yearBand: true, streamGroup: true, gender: true, answers: true, qualityFlag: true },
    });
    const summary = summariseWave(rows.map(toResponseRow));
    const now = new Date();
    await prisma.$transaction([
      prisma.waveAggregate.upsert({
        where: { waveId },
        create: { waveId, payload: JSON.stringify(summary), computedBy: session.user.id },
        update: { payload: JSON.stringify(summary), computedAt: now, computedBy: session.user.id },
      }),
      prisma.wave.update({ where: { id: waveId }, data: { status: 'CLOSED', closedAt: now, aggregatedAt: now } }),
    ]);
    await recordAudit(session.user, 'wave.close', 'Wave', { waveId, responses: summary.responses });
  } else if (action === 'open') {
    await prisma.waveAggregate.deleteMany({ where: { waveId } });
    await prisma.wave.update({
      where: { id: waveId },
      data: { status: 'OPEN', openedAt: new Date(), closedAt: null, aggregatedAt: null },
    });
    await recordAudit(session.user, 'wave.open', 'Wave', { waveId });
  } else {
    redirect('/admin?error=wave');
  }

  revalidatePath('/admin');
  redirect('/admin?saved=wave');
}

const ROLES = ['FOCAL', 'DISTRICT', 'CENTRE', 'ADMIN'] as const;

export async function createUser(formData: FormData) {
  const session = await getAdmin();
  const email = cleanText(formData.get('email'), 120).toLowerCase();
  const name = cleanText(formData.get('name'), 80);
  const role = cleanText(formData.get('role'), 20);
  const password = cleanText(formData.get('password'), 100);
  const districtId = cleanText(formData.get('districtId'), 60);
  const collegeId = cleanText(formData.get('collegeId'), 60);
  const centreId = cleanText(formData.get('centreId'), 60);

  if (!isOneOf(role, ROLES)) redirect('/admin?error=role');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect('/admin?error=email');
  if (name.length < 2) redirect('/admin?error=name');
  if (password.length < 8) redirect('/admin?error=password');

  let resolvedDistrictId: string | null = null;
  let resolvedCollegeId: string | null = null;
  let resolvedCentreId: string | null = null;

  if (role === 'FOCAL') {
    const college = await prisma.college.findUnique({ where: { id: collegeId }, select: { id: true, districtId: true } });
    if (!college) redirect('/admin?error=college');
    resolvedCollegeId = college.id;
    resolvedDistrictId = college.districtId;
  } else if (role === 'DISTRICT') {
    const district = await prisma.district.findUnique({ where: { id: districtId }, select: { id: true } });
    if (!district) redirect('/admin?error=district');
    resolvedDistrictId = district.id;
  } else if (role === 'CENTRE') {
    const centre = await prisma.serviceDirectoryEntry.findUnique({
      where: { id: centreId },
      select: { id: true, districtId: true },
    });
    if (!centre) redirect('/admin?error=centre');
    resolvedCentreId = centre.id;
    resolvedDistrictId = centre.districtId;
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) redirect('/admin?error=emailexists');

  await prisma.user.create({
    data: {
      email,
      name,
      role,
      passwordHash: bcrypt.hashSync(password, 10),
      districtId: resolvedDistrictId,
      collegeId: resolvedCollegeId,
      centreId: resolvedCentreId,
    },
  });
  await recordAudit(session.user, 'user.create', 'User', { email, role });
  revalidatePath('/admin');
  redirect('/admin?saved=user');
}

export async function saveRule(formData: FormData) {
  const session = await getAdmin();
  const id = cleanText(formData.get('id'), 60);
  const rule = await prisma.ruleTableEntry.findUnique({ where: { id } });
  if (!rule) redirect('/admin?error=rule');

  const conditions = parseConditions(rule.conditions).map((condition, index) => {
    const threshold = clampInt(formData.get(`threshold_${index}`), 0, 100, condition.threshold);
    return { ...condition, threshold };
  });
  const enabled = formData.get('enabled') === 'on';

  await prisma.ruleTableEntry.update({
    where: { id },
    data: { conditions: JSON.stringify(conditions), enabled },
  });
  await recordAudit(session.user, 'rule.update', 'RuleTableEntry', { id, enabled });
  revalidatePath('/admin');
  redirect('/admin?saved=rule');
}

export async function toggleQuestion(formData: FormData) {
  const session = await getAdmin();
  const id = cleanText(formData.get('id'), 60);
  const active = formData.get('active') === 'true';
  await prisma.question.update({ where: { id }, data: { active } });
  await recordAudit(session.user, 'question.toggle', 'Question', { id, active });
  revalidatePath('/admin');
  redirect('/admin?saved=question');
}

export async function runRetentionNow() {
  const session = await getAdmin();
  const result = await runRetention(session.user);
  revalidatePath('/admin');
  redirect(`/admin?saved=retention&deleted=${result.deleted}`);
}
