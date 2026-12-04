'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePage } from '@/lib/session';
import { assertNoPII, cleanText, isOneOf, parseOptionalInt, ValidationError } from '@/lib/validate';
import { INDICATORS } from '@/lib/scoring';
import { ACTION_STATUSES, ACTION_TYPES } from '@/lib/rules';
import { recordAudit } from '@/lib/audit';
import { summariseWave } from '@/lib/summary';
import { toResponseRow } from '@/lib/rows';
import { loadCollegeDashboard } from '@/lib/loaders';
import { buildNinetyDayPlan, isIsoDate } from '@/lib/plan';
import { playbookFor } from '@/lib/playbooks';

async function getFocal() {
  const session = await requirePage(['FOCAL']);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { collegeId: true },
  });
  if (!user?.collegeId) redirect('/login');
  return { session, collegeId: user.collegeId };
}

function piiProblem(...texts: (string | null | undefined)[]): boolean {
  try {
    assertNoPII(...texts);
    return false;
  } catch (error) {
    if (error instanceof ValidationError) return true;
    return true;
  }
}

export async function planAction(formData: FormData) {
  const { session, collegeId } = await getFocal();

  const actionType = cleanText(formData.get('actionType'), 40);
  const description = cleanText(formData.get('description'), 500);
  const notes = cleanText(formData.get('notes'), 400);
  const status = cleanText(formData.get('status'), 20);
  const scheduledRaw = cleanText(formData.get('scheduledFor'), 20);
  const targetIndicator = cleanText(formData.get('targetIndicator'), 40);
  const baselineRaw = cleanText(formData.get('baselineWaveLabel'), 10);
  const ownerRole = cleanText(formData.get('ownerRole'), 80);
  const sessionsHeld = parseOptionalInt(formData.get('sessionsHeld'), 0, 500);
  const attendanceCount = parseOptionalInt(formData.get('attendanceCount'), 0, 100000);

  if (!isOneOf(actionType, ACTION_TYPES.map((type) => type.key))) redirect('/college?error=type#actions');
  if (!isOneOf(status, ACTION_STATUSES.map((item) => item.key))) redirect('/college?error=type#actions');
  if (description.length < 3) redirect('/college?error=empty#actions');
  if (piiProblem(description, notes, ownerRole)) redirect('/college?error=pii#actions');
  if (targetIndicator && !isOneOf(targetIndicator, INDICATORS.map((item) => item.key))) {
    redirect('/college?error=type#actions');
  }

  // The baseline must be one of this college's own waves; never another campus.
  let baselineWaveLabel: string | null = null;
  if (targetIndicator) {
    const waves = await prisma.wave.findMany({ where: { collegeId }, select: { label: true } });
    const labels = waves.map((wave) => wave.label);
    if (!baselineRaw || !labels.includes(baselineRaw)) redirect('/college?error=scope#actions');
    baselineWaveLabel = baselineRaw;
  }

  const scheduledFor = /^\d{4}-\d{2}-\d{2}$/.test(scheduledRaw)
    ? new Date(`${scheduledRaw}T00:00:00.000Z`)
    : null;

  const created = await prisma.actionLog.create({
    data: {
      collegeId,
      actionType,
      description,
      notes: notes || null,
      status,
      scheduledFor,
      targetIndicator: targetIndicator || null,
      baselineWaveLabel,
      ownerRole: ownerRole || null,
      sessionsHeld,
      attendanceCount,
      createdById: session.user.id,
    },
  });

  await recordAudit(session.user, 'action.create', 'ActionLog', {
    actionId: created.id,
    actionType,
    targetIndicator: targetIndicator || null,
  });
  revalidatePath('/college');
  redirect('/college?saved=action#actions');
}

export async function updateActionStatus(formData: FormData) {
  const { session, collegeId } = await getFocal();
  const actionId = cleanText(formData.get('actionId'), 60);
  const status = cleanText(formData.get('status'), 20);
  if (!isOneOf(status, ACTION_STATUSES.map((item) => item.key))) redirect('/college?error=type#actions');

  const action = await prisma.actionLog.findUnique({ where: { id: actionId }, select: { collegeId: true } });
  if (!action || action.collegeId !== collegeId) redirect('/college?error=scope#actions');

  // Progress numbers are optional and group-level; a blank field leaves the stored value unchanged.
  const sessionsHeld = parseOptionalInt(formData.get('sessionsHeld'), 0, 500);
  const attendanceCount = parseOptionalInt(formData.get('attendanceCount'), 0, 100000);

  await prisma.actionLog.update({
    where: { id: actionId },
    data: {
      status,
      ...(sessionsHeld !== null ? { sessionsHeld } : {}),
      ...(attendanceCount !== null ? { attendanceCount } : {}),
    },
  });
  await recordAudit(session.user, 'action.update', 'ActionLog', { actionId, status });
  revalidatePath('/college');
  redirect('/college?saved=status#actions');
}

export async function updateTarget(formData: FormData) {
  const { session, collegeId } = await getFocal();
  const metricKey = cleanText(formData.get('metricKey'), 60);
  const target = cleanText(formData.get('target'), 60);
  if (!metricKey) redirect('/college?error=type#scorecard');
  if (!target) redirect('/college?error=empty#scorecard');
  if (piiProblem(target)) redirect('/college?error=pii#scorecard');

  await prisma.scorecardTarget.upsert({
    where: { collegeId_metricKey: { collegeId, metricKey } },
    create: { collegeId, metricKey, target },
    update: { target },
  });
  await recordAudit(session.user, 'scorecard.target.update', 'ScorecardTarget', { metricKey });
  revalidatePath('/college');
  redirect('/college?saved=target#scorecard');
}

export async function closeWave(formData: FormData) {
  const { session, collegeId } = await getFocal();
  const waveId = cleanText(formData.get('waveId'), 60);
  const wave = await prisma.wave.findUnique({ where: { id: waveId }, select: { id: true, collegeId: true, status: true, label: true } });
  if (!wave || wave.collegeId !== collegeId) redirect('/college/waves?error=scope');
  if (wave.status === 'CLOSED') redirect('/college/waves?error=closed');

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
    prisma.wave.update({
      where: { id: waveId },
      data: { status: 'CLOSED', closedAt: now, aggregatedAt: now },
    }),
  ]);

  await recordAudit(session.user, 'wave.close', 'Wave', { waveId, label: wave.label, responses: summary.responses });
  revalidatePath('/college');
  revalidatePath('/college/waves');
  redirect('/college/waves?saved=closed');
}

/**
 * Turn the 90-day plan into planned entries in the action log.
 *
 * The plan is rebuilt on the server from the college's own dashboard data; only
 * the wave label and start date are read from the form. Action types that are
 * already planned or in progress are skipped so a click cannot duplicate work.
 */
export async function adoptPlan(formData: FormData) {
  const { session, collegeId } = await getFocal();
  const waveLabel = cleanText(formData.get('wave'), 10);
  const startRaw = cleanText(formData.get('start'), 12);
  const start = isIsoDate(startRaw) ? startRaw : new Date().toISOString().slice(0, 10);

  // Rebuild the plan on the server so nothing is trusted from the browser.
  const data = await loadCollegeDashboard(collegeId, waveLabel || undefined);
  if (!data) redirect('/college/plan?error=scope');
  if (waveLabel && !data.waves.some((wave) => wave.label === waveLabel)) redirect('/college/plan?error=scope');

  const existing = await prisma.actionLog.findMany({ where: { collegeId }, select: { actionType: true, status: true } });
  const plan = buildNinetyDayPlan({
    waveLabel: data.dashboard.wave.label,
    startDate: start,
    suggestions: data.dashboard.suggestions,
    actions: existing,
  });

  let created = 0;
  for (const priority of plan.priorities) {
    if (existing.some((action) => action.actionType === priority.actionType && action.status !== 'DONE')) continue;
    const playbook = playbookFor(priority.actionType);
    if (!playbook) continue;
    const deliver = priority.phases.find((phase) => phase.key === 'deliver');
    await prisma.actionLog.create({
      data: {
        collegeId,
        actionType: priority.actionType,
        description: `${playbook.title}: ${playbook.tagline}`,
        notes: `Created from the 90-day plan (${plan.startDate} to ${plan.endDate}).`,
        status: 'PLANNED',
        scheduledFor: deliver ? new Date(`${deliver.startDate}T00:00:00.000Z`) : null,
        targetIndicator: priority.targetIndicator,
        baselineWaveLabel: data.dashboard.wave.label,
        ownerRole: priority.ownerRole,
        createdById: session.user.id,
      },
    });
    created += 1;
  }

  await recordAudit(session.user, 'plan.adopt', 'ActionLog', { wave: data.dashboard.wave.label, created });
  revalidatePath('/college');
  revalidatePath('/college/plan');
  redirect(`/college/plan?saved=plan&created=${created}`);
}
