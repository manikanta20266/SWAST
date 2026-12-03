import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { SignOutButton } from '@/components/sign-out-button';
import { NON_CAUSAL_DISCLAIMER, SYNTHETIC_BANNER } from '@/lib/constants';

export function StaffShell({
  title,
  subtitle,
  roleLabel,
  nav,
  children,
}: {
  title: string;
  subtitle?: string;
  roleLabel: string;
  nav?: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-warning">{SYNTHETIC_BANNER}</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{roleLabel}</Badge>
          <SignOutButton />
        </div>
      </div>
      {nav && nav.length > 0 ? (
        <nav aria-label="Section" className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="text-primary hover:text-primary-dark">
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
      <div className="mt-6 space-y-6">{children}</div>
      <p className="mt-10 rounded-xl border border-line bg-white px-4 py-3 text-xs text-muted">
        Aggregates only. Cells below the configured minimum group size are never shown, and complementary suppression
        stops deduction. {NON_CAUSAL_DISCLAIMER}
      </p>
    </div>
  );
}
