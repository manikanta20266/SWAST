import { prisma } from './db';
import { clampMinCell, DEFAULT_MIN_CELL } from './privacy';

export async function getSettings() {
  const existing = await prisma.settings.findUnique({ where: { id: 1 } });
  if (existing) {
    return { ...existing, minCell: clampMinCell(existing.minCell) };
  }
  const created = await prisma.settings.create({
    data: { id: 1, minCell: DEFAULT_MIN_CELL, retentionDays: 180 },
  });
  return { ...created, minCell: clampMinCell(created.minCell) };
}

export async function updateSettings(input: { minCell?: number; retentionDays?: number }) {
  const current = await getSettings();
  const minCell = input.minCell === undefined ? current.minCell : clampMinCell(input.minCell);
  const retentionDays =
    input.retentionDays === undefined
      ? current.retentionDays
      : Math.max(30, Math.min(3650, Math.round(input.retentionDays)));
  return prisma.settings.update({
    where: { id: 1 },
    data: { minCell, retentionDays },
  });
}
