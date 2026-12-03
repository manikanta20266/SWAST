import { PrismaClient } from '@prisma/client';
import { runRetention } from '../lib/retention';

const prisma = new PrismaClient();

async function main() {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true, role: true } });
  const result = await runRetention(admin ?? undefined);
  console.log(
    `Retention job: retentionDays=${result.retentionDays}, cutoff=${result.cutoff}, deleted ${result.deleted} raw responses across ${result.waves.length} closed+aggregated waves.`,
  );
  if (settings) console.log(`MIN_CELL=${settings.minCell}. Aggregates (wave snapshots) were kept.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
