import type { Session } from 'next-auth';
import { prisma } from './db';

/** Audit log of staff actions only — never students, never survey routes. */
export async function recordAudit(
  actor: Pick<Session['user'], 'id' | 'role'> | null | undefined,
  action: string,
  entity?: string,
  meta?: Record<string, unknown>,
): Promise<void> {
  if (!actor?.id) return;
  try {
    const user = await prisma.user.findUnique({ where: { id: actor.id }, select: { id: true, role: true } });
    if (!user) return;
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorRole: user.role,
        action,
        entity: entity ?? null,
        meta: meta ? JSON.stringify(meta) : null,
      },
    });
  } catch {
    // Auditing must never break a page render.
  }
}
