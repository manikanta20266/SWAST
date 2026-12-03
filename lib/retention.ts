import { prisma } from './db';
import { getSettings } from './settings';

/**
 * Retention job: raw responses are deleted N days after a wave was closed and
 * aggregated. Aggregates are computed from the same rows before deletion and
 * remain available only as group-level numbers in dashboards (which are built
 * from stored wave metadata + this job's report), never as rows.
 */
export async function runRetention(actor?: { id: string; role: string } | null) {
  const settings = await getSettings();
  const cutoff = new Date(Date.now() - settings.retentionDays * 24 * 60 * 60 * 1000);

  const eligibleWaves = await prisma.wave.findMany({
    where: { closedAt: { not: null, lt: cutoff }, aggregatedAt: { not: null } },
    select: { id: true, label: true, collegeId: true, closedAt: true, _count: { select: { responses: true } } },
  });

  let deleted = 0;
  const waves: { waveId: string; label: string; collegeId: string; deleted: number }[] = [];
  for (const wave of eligibleWaves) {
    const result = await prisma.response.deleteMany({ where: { waveId: wave.id } });
    deleted += result.count;
    waves.push({ waveId: wave.id, label: wave.label, collegeId: wave.collegeId, deleted: result.count });
  }

  if (actor?.id) {
    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        actorRole: actor.role,
        action: 'retention.run',
        entity: 'Response',
        meta: JSON.stringify({ deleted, waves: waves.length, retentionDays: settings.retentionDays }),
      },
    });
  }

  return { deleted, waves, retentionDays: settings.retentionDays, cutoff: cutoff.toISOString() };
}
