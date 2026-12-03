import { PrismaClient } from '@prisma/client';
import { seedDemoData } from '../lib/demoSeed';

const prisma = new PrismaClient();

async function main() {
  const result = await seedDemoData(prisma);
  console.log(
    `Seeded synthetic demo data: ${result.districts} districts, ${result.colleges} colleges, ${result.responses} anonymous responses.`,
  );
  console.log('SYNTHETIC DEMO DATA, NOT REAL STUDENTS');
  console.log('Staff demo password for every seeded account: demo1234');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
