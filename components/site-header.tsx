import Link from 'next/link';
import { SYNTHETIC_BANNER } from '@/lib/constants';

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-3 no-underline" aria-label="Project SWAST home">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-lg font-bold text-white"
          >
            S
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold text-ink">Project SWAST</span>
            <span className="block text-[11px] text-muted">Stronger support. Safer choices.</span>
          </span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
          <Link href="/help" className="text-body hover:text-primary">
            Get support
          </Link>
          <Link href="/demo" className="text-body hover:text-primary">
            3-minute demo
          </Link>
          <Link href="/login" className="text-primary hover:text-primary-dark">
            Staff sign in
          </Link>
        </nav>
      </div>
      <p className="sr-only">{SYNTHETIC_BANNER}</p>
    </header>
  );
}
