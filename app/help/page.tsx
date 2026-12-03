import en from '@/i18n/en.json';
import kn from '@/i18n/kn.json';
import { prisma } from '@/lib/db';
import { HelpContent } from './help-content';

export const dynamic = 'force-dynamic';

export default async function HelpPage() {
  const entries = await prisma.serviceDirectoryEntry.findMany({
    include: { district: { select: { name: true } } },
    orderBy: [{ district: { name: 'asc' } }, { name: 'asc' }],
  });

  return (
    <HelpContent
      dictionaries={{ en, kn }}
      entries={entries.map((entry) => ({
        id: entry.id,
        name: entry.name,
        type: entry.type,
        district: entry.district.name,
        lastVerified: entry.lastVerified ? entry.lastVerified.toISOString().slice(0, 10) : null,
        isDemo: entry.isDemo,
      }))}
    />
  );
}
